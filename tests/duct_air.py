"""Test production assets with local account responses and no external requests."""
import csv
import io
import json
import os
from playwright.sync_api import expect, sync_playwright
from workspace_panel import ORIGIN, serve


def check(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=790), has_touch=True, is_mobile=width < 600)
    errors, loads = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: loads.append(r.url) if 'AirPanel-' in r.url else None)
    page.set_default_timeout(9000)
    page.route('**/*', serve)
    for path in ('session', 'visit', 'save-check'):
        page.route(ORIGIN+'/api/'+path, lambda r: r.fulfill(json=dict(provider='Google', owner=False, member=True)))
    editor = page.get_by_role('region', name='Hoods and airflow')
    panel = page.locator('section[data-km-compact]')

    def button(name):
        return page.get_by_role('button', name=name, exact=True)

    def download(name):
        with page.expect_download() as event:
            button(name).tap()
        return event.value.path().read_bytes()

    def edit(name, value):
        field = editor.get_by_label(name, exact=True)
        field.fill(value)
        field.blur()

    def fits(name):
        assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1')
        assert editor.evaluate('e=>Array.from(e.querySelectorAll("button:not(.km-spin button),.km-spin,input,select")).every(b=>!b.offsetHeight||b.offsetHeight>=44)')
        if os.getenv('KM_SHOTS'):
            editor.screenshot(path=os.environ['KM_SHOTS']+'/air-'+name+'-'+str(width)+'.png')

    try:
        page.goto(ORIGIN+'/?app=kerfmesh.duct&site=air')
        expect(button('Hoods & air')).to_be_visible()
        assert not loads
        button('Hoods & air').tap()
        expect(editor).to_contain_text('3 hoods')
        expect(editor).to_contain_text('1500 m³/h')
        assert loads
        fits('outlets')
        button('B1 hood').tap()
        expect(editor).to_contain_text('2 hoods')
        button('B1 hood').tap()
        button('3D').tap()
        expect(editor.locator('canvas')).to_be_visible()
        button('Plan').tap()
        button('CFM').tap()
        edit('B1 flow', '300')
        button('m³/h').tap()
        assert abs(float(editor.get_by_role('spinbutton',name='B1 flow',exact=True).input_value())-509.703238656) < 1e-5
        button('Cancel').tap()
        button('Hoods & air').tap()
        button('Losses').tap()
        expect(editor).to_contain_text('Critical path · B2')
        expect(editor).to_contain_text('98.37 Pa')
        fits('losses')
        report = list(csv.reader(io.StringIO(download('Export pressure CSV').decode())))
        assert [r[0] for r in report[1:4]] == ['Main', 'B1', 'B2']
        assert abs(float(report[3][6])-98.3736) < .001 and report[3][7] == 'Yes'
        editor.locator('summary').filter(has_text='Loss coefficients').tap()
        edit('T junction K', '')
        expect(editor).to_contain_text('Needed for pressure')
        expect(button('Export pressure CSV')).to_have_count(0)
        edit('T junction K', '0.6')
        button('Auto size').tap()
        expect(editor).to_contain_text('Ø355 mm')
        expect(editor).to_contain_text('32.44 Pa')
        fits('sizes')
        button('Lock S1').tap()
        expect(editor).to_contain_text('above target')
        expect(button('Apply sizes')).to_have_count(0)
        button('Lock S1').tap()
        button('Apply sizes').tap()
        expect(editor).to_have_count(0)
        saved = download('Save')
        values = json.loads(saved)['values']
        assert [values[k] for k in ['diameter','size2','outlet1','outlet2']] == [355,280,180,160]
        button('Undo').tap()
        assert json.loads(download('Save'))['values']['diameter'] == 250
        button('Apps and add-ins').tap()
        with page.expect_file_chooser() as chooser:
            button('Open project').tap()
        chooser.value.set_files(dict(name='air.kmduct', mimeType='application/json', buffer=saved))
        button('Hoods & air').tap()
        button('Losses').tap()
        expect(editor).to_contain_text('32.44 Pa')
        button('Outlets').tap()
        editor.locator('summary').filter(has_text='B1 hood dimensions').tap()
        edit('B1 length', '12000')
        expect(editor.get_by_role('alert')).to_be_visible()
        expect(button('Apply changes')).to_be_disabled()
        edit('B1 length', '950')
        button('Apply changes').tap()
        assert json.loads(download('Save'))['values']['hoodLen1'] == 950
        if width == 390:
            # A uniform trunk only needs a transition coefficient in the proposal.
            project = json.loads(saved)
            project['values'].update(diameter=250, ceilingGap=150, wallGap=1875, size2=0, high2=0, transitionK=-1)
            button('Apps and add-ins').tap()
            with page.expect_file_chooser() as chooser:
                button('Open project').tap()
            chooser.value.set_files(dict(name='uniform.kmduct', mimeType='application/json', buffer=json.dumps(project).encode()))
            button('Hoods & air').tap()
            button('Auto size').tap()
            expect(editor).to_contain_text('Pressure pending · Transition K')
            edit('Transition K', '0.2')
            expect(editor).to_contain_text('32.44 Pa')
            button('Apply sizes').tap()
            assert json.loads(download('Save'))['values']['transitionK'] == .2
        print('Hoods, flow, sizing, CSV, undo and reopen passed', width, flush=True)
    finally:
        page.close()
        assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        for w in (320, 390, 1280):
            check(browser, w)
        browser.close()
