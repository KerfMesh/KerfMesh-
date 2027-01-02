"""Touch and export checks against built assets. Account responses are local fixtures."""
import csv
import io
import json
import os
from playwright.sync_api import expect, sync_playwright
from workspace_panel import ORIGIN, serve


def check(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=800), has_touch=True, is_mobile=width < 600)
    errors, loads = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: loads.append(r.url))
    page.set_default_timeout(11000)
    page.route('**/*', serve)
    for path in ('session', 'visit', 'save-check'):
        page.route(ORIGIN+'/api/'+path, lambda r: r.fulfill(json=dict(provider='Google', owner=False, member=True)))
    editor = page.get_by_role('region', name='Hoods and airflow')
    panel = page.locator('section[data-km-compact]')
    model = 'STXD 10 · 1600 rpm'

    def button(name):
        return page.get_by_role('button', name=name, exact=True)

    def download(name):
        with page.expect_download() as event:
            button(name).tap()
        return event.value.path().read_bytes()

    def read_csv(name):
        return list(csv.DictReader(io.StringIO(download(name).decode())))

    def edit(label, value):
        field = editor.get_by_label(label, exact=True)
        field.fill(value)
        field.blur()

    def fits(name):
        assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1')
        assert editor.evaluate('e=>Array.from(e.querySelectorAll("button:not(.km-spin button),.km-spin,input,select,summary")).every(b=>!b.offsetHeight||b.offsetHeight>=44)')
        if os.getenv('KM_SHOTS'):
            editor.screenshot(path=os.environ['KM_SHOTS']+'/duct-'+name+'-'+str(width)+'.png')

    try:
        if width == 390:
            page.goto(ORIGIN+'/?app=kerfmesh.duct&site=air')
            button('Hoods & air').tap()
            expect(editor).to_contain_text('3 hoods')
            assert not any('BalanceReview-' in url or 'FanReview-' in url for url in loads)
        page.goto(ORIGIN+'/?app=kerfmesh.duct&site=balance')
        expect(editor).to_contain_text('Balanced pressure · 139.10 Pa')
        assert not any('FanReview-' in url for url in loads)
        expect(editor).to_contain_text('491.27')
        expect(editor).to_contain_text('Add 55.75 Pa')
        fits('balance')
        rows = read_csv('Export balance CSV')
        assert [r['Outlet'] for r in rows] == ['Main', 'B1', 'B2']
        assert abs(sum(float(r['Predicted open m³/h']) for r in rows)-1500) < .001
        assert float(rows[2]['Add Pa']) == 0 and rows[2]['Critical'] == 'Yes'
        button('Velocity').tap()
        table = editor.get_by_role('table', name='Velocity by section')
        expect(editor.get_by_role('img', name='Duct velocity map')).to_be_visible()
        expect(editor).to_contain_text('Peak 9.73 m/s')
        expect(table).to_contain_text('S1 after B1')
        fits('velocity')
        button('Before balance').tap()
        expect(table).to_contain_text('491.27')
        expect(table).to_contain_text('264.52')
        button('Design').tap()
        expect(table).not_to_contain_text('491.27')
        button('Fan curves').tap()
        expect(editor).to_contain_text('Operating point · 1604.2 m³/h at 159.09 Pa')
        expect(editor.get_by_role('img', name='Fan and system curves · '+model)).to_be_visible()
        assert any('FanReview-' in url for url in loads)
        expect(editor).to_contain_text('164 W')
        fits('fan')
        data = read_csv('Export blower CSV')
        assert len(data) == 3 and data[0]['Model'] == model and data[0]['Closest match'] == 'Yes'
        assert all(r['Selected'] == '' for r in data)
        assert data[-1]['Status'] == 'outside'
        assert not any('price' in k.lower() for k in data[0])
        button('Use '+model).tap()
        expect(editor).to_contain_text('Selected · '+model)
        expect(button('Export blower CSV')).to_have_count(0)
        button('Apply changes').tap()
        saved = download('Save')
        assert json.loads(saved)['values']['fanChoice'] == model
        button('Undo').tap()
        assert json.loads(download('Save'))['values']['fanChoice'] == 'Compare'
        button('Apps and add-ins').tap()
        with page.expect_file_chooser() as chooser:
            button('Open project').tap()
        chooser.value.set_files(dict(name='balance.kmduct', mimeType='application/json', buffer=saved))
        button('Hoods & air').tap()
        button('Fan curves').tap()
        expect(editor).to_contain_text('Selected · '+model)
        button('CFM').tap()
        expect(editor).to_contain_text('CFM at 139.10 Pa')
        button('Losses').tap()
        editor.locator('summary').filter(has_text='Loss coefficients').tap()
        edit('Other losses','400')
        button('Fan curves').tap()
        expect(editor).to_contain_text('No catalogue match')
        expect(editor).to_contain_text('Selected blower does not pass')
        expect(button('Use '+model)).to_have_count(0)
        button('Losses').tap()
        editor.locator('summary').filter(has_text='Loss coefficients').tap()
        edit('T junction K','')
        button('Balance').tap()
        expect(editor).to_contain_text('Needed for balance')
        button('Fan curves').tap()
        expect(editor).to_contain_text('Needed for blower curves')
        expect(editor.get_by_role('img')).to_have_count(0)
        button('Velocity').tap()
        expect(table).to_be_visible()
        button('Outlets').tap()
        edit('B2 flow','')
        button('Velocity').tap()
        expect(editor).to_contain_text('Velocity unavailable')
        expect(table).to_have_count(0)
        button('Cancel').tap()
        if width == 390:
            button('Edit blower').tap()
            panel.locator('summary').filter(has_text='Blower & outdoor costs').tap()
            button('Compare fan curves').tap()
            expect(panel).to_contain_text('Selected · '+model)
            button('Outside wall').tap()
            expect(panel).to_contain_text('at 123.88 Pa')
            panel.locator('summary').filter(has_text='STXD 12 · 1500 rpm').tap()
            button('Use STXD 12 · 1500 rpm').tap()
            button('Use this plan').tap()
            assert json.loads(download('Save'))['values']['fanChoice'] == 'STXD 12 · 1500 rpm'
        print('Balance, velocity, curves, export, missing inputs and reopen passed',width,flush=True)
    except Exception:
        print(panel.inner_text()[-850:],errors,flush=True)
        raise
    finally:
        page.close()
        assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        for w in (320,390,1280):
            check(browser,w)
        browser.close()
