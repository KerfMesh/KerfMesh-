"""Offline Chromium touch checks for the built workspace. Session responses are fixtures."""
import json
import os
from playwright.sync_api import expect, sync_playwright
from workspace_panel import ORIGIN, serve


def check(browser, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=True, is_mobile=True)
    errors, saves = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(7000)
    page.route('**/*', serve)

    def identity(route):
        if route.request.url.endswith('/save-check'):
            saves.append(route.request.method)
        route.fulfill(json=dict(provider='Google', owner=False, member=True))

    for name in ('session', 'visit', 'save-check'):
        page.route(ORIGIN + '/api/' + name, identity)
    page.add_init_script("""navigator.mediaDevices.getUserMedia = async () => {
        window.cameraDenied = true
        throw new DOMException('Denied in fixture', 'NotAllowedError')
    }""")
    cdp = page.context.new_cdp_session(page)

    def touch(kind, *points):
        cdp.send('Input.dispatchTouchEvent', dict(type='touch' + kind,
                 touchPoints=[dict(x=x, y=y, id=i+1) for i, (x, y) in enumerate(points)]))

    def center(el):
        el.evaluate("el=>el.scrollIntoView({block:'center'})")
        r = el.bounding_box()
        return round(r['x']+r['width']/2), round(r['y']+r['height']/2)

    def button(name):
        return page.get_by_role('button', name=name, exact=True)

    def download(name):
        with page.expect_download() as result:
            button(name).tap()
        return result.value.path().read_bytes()

    def interrupt(el):
        x, y = center(el)
        touch('Start', (x, y))
        touch('Move', (x+15, y))
        touch('Cancel')
        touch('Start', (x, y))
        touch('Start', (x, y), (x-45, y))
        touch('Move', (x+15, y), (x-45, y))
        touch('End')

    try:
        page.goto(ORIGIN + '/?app=kerfmesh.duct&site=start')
        button('Skip guide').tap()
        length = page.get_by_label('First pipe length (m)')
        length.fill('1.35')
        length.blur()
        button('Place first pipe').tap()
        expect(button('Place blower')).to_be_visible()
        button('Column').tap()
        plan = page.get_by_role('img', name='Dimensioned site drawing with duct, supports and equipment')
        interrupt(plan)
        expect(button('Add column')).to_be_visible()
        x, y = center(plan)
        touch('Start', (x, y))
        page.set_viewport_size(dict(width=height, height=width))
        page.evaluate('() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
        touch('End')
        expect(button('Add column')).to_be_visible()
        expect(button('Place blower')).to_be_visible()
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate('() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
        page.touchscreen.tap(*center(plan))
        expect(button('Remove column')).to_be_visible()
        button('Undo').tap()
        expect(button('Add column')).to_be_visible()
        button('Redo').tap()
        expect(button('Remove column')).to_be_visible()
        button('Place blower').tap()
        side = page.get_by_label('Side elevation from duct to blower')
        reach = page.get_by_role('spinbutton',name='Outside distance',exact=True)
        original = reach.input_value()
        interrupt(side)
        expect(reach).to_have_value(original)
        x, y = center(side)
        touch('Start', (x, y))
        touch('Move', (x-12, y))
        touch('End')
        expect(reach).not_to_have_value(original)
        button('Use this plan').tap()
        expect(button('Edit blower')).to_be_visible()
        canvas = page.locator('section[data-km-compact] canvas')
        x, y = center(canvas)
        touch('Start', (x-25, y), (x+25, y))
        touch('Move', (x-45, y), (x+45, y))
        touch('End')
        expect(button('View controls')).not_to_have_text('100%')
        button('View controls').tap()
        button('Reset view').tap()
        expect(button('View controls')).to_have_text('100%')
        button('Place in camera').tap()
        expect(button('Retry camera')).to_be_visible()
        assert page.evaluate('window.cameraDenied')
        button('Plan').tap()
        data = download('Save')
        values = json.loads(data)['values']
        assert values['legCount'] == 1 and values['span1'] == 1.35
        assert values['column'] == 'On' and values['blower'] == 'Outside wall'
        assert values['fanReach'] != float(original)
        assert saves == ['POST']
        button('Tools').tap()
        csv = download('Export CSV')
        assert len(csv.splitlines()) > 2
        button('Apps and add-ins').tap()
        with page.expect_file_chooser() as chooser:
            button('Open project').tap()
        chooser.value.set_files(dict(name='touch.kmduct', mimeType='application/json', buffer=data))
        expect(button('Edit blower')).to_be_visible()
        assert json.loads(download('Save')) == json.loads(data)
        assert saves == ['POST', 'POST']
        button('Tools').tap()
        assert download('Export CSV') == csv
        button('Duct run').tap()
        button('Set inlet').tap()
        run = page.get_by_label('Duct plan and supports')
        inlet = run.locator('circle[r=".085"]').first
        before = inlet.get_attribute('cx')
        interrupt(run)
        expect(inlet).to_have_attribute('cx', before)
        page.touchscreen.tap(*center(run))
        expect(inlet).not_to_have_attribute('cx', before)
        button('Undo').tap()
        expect(inlet).to_have_attribute('cx', before)
        assert not errors, errors
        print('Touch, undo, reopen and estimate passed', width, flush=True)
    except Exception:
        print(page.locator('body').inner_text()[:1300], errors, flush=True)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        for size in [(320, 640), (390, 844)]:
            check(browser, *size)
        browser.close()
