"""Built guides and real editor with Playwright's offline asset fixture."""
import os
from playwright.sync_api import sync_playwright, expect
from workspace_panel import ORIGIN, serve, BUILD


def check(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=830), is_mobile=width<600, has_touch=True)
    errors, loads = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda req: loads.append(req.url))
    page.route('**/*', serve)
    page.set_default_timeout(12000)
    popup = page.locator('dialog.km-adjust')
    value = popup.get_by_role('spinbutton')
    units = popup.get_by_label('Entry unit')
    def tap(text):
        popup.get_by_role('button', name=text, exact=True).tap()
    def adjust(field):
        chip = field.locator('..').locator('.km-unit')
        chip.tap()
        expect(popup).to_be_visible()
        assert popup.evaluate('d => d.scrollWidth<=d.clientWidth+1')
        assert popup.locator('button,select:visible').evaluate_all(
            'nodes=>nodes.every(n=>n.getBoundingClientRect().height>=44)')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    page.goto(ORIGIN+'/duct-planner/index.html')
    length = page.locator('.quick [name="straightLength"]')
    link = page.locator('.quick .cta')
    expect(length).to_have_value('5')
    initial = link.get_attribute('href')
    assert not any('/adjust-' in u for u in loads)
    adjust(length)
    assert sum('/adjust-' in u for u in loads)==1
    tap('Increase whole')
    tap('Decrease decimal')
    expect(value).to_have_value('5.9')
    popup.get_by_label('Decimal step').select_option('0.01')
    tap('Increase decimal')
    expect(value).to_have_value('5.91')
    tap('Cancel')
    expect(length).to_have_value('5')
    assert link.get_attribute('href')==initial
    adjust(length)
    for unit in ['ft','in','mm','cm','m']:
        units.select_option(unit)
    expect(value).to_have_value('5')
    value.fill('1001')
    expect(popup.get_by_role('button',name='Apply')).to_be_disabled()
    value.fill('1000')
    expect(popup.get_by_role('button',name='Increase whole')).to_be_disabled()
    units.select_option('cm')
    value.fill('550')
    tap('Increase decimal')
    expect(popup).to_contain_text('5.501 m')
    tap('Apply')
    expect(length).to_have_value('5.501')
    expect(page.locator('.live figure')).to_contain_text('5.501 m')
    assert 'straightLength=5.501' in link.get_attribute('href')
    assert not any('.wasm' in u or '/api/save-check' in u for u in loads)
    link.tap()
    group = page.get_by_role('group',name='Parameter groups')
    group.get_by_role('button',name='Length',exact=True).click()
    field = page.locator('.controls input[id$="-straightLength"]')
    expect(field).to_have_value('5.501')
    adjust(field)
    popup.get_by_label('Decimal step').select_option('0.001')
    tap('Decrease decimal')
    tap('Apply')
    expect(field).to_have_value('5.5')
    page.get_by_role('button',name='Undo',exact=True).first.click()
    expect(field).to_have_value('5.501')

    page.goto(ORIGIN+'/duct-sizing-calculator/index.html')
    flow = page.locator('.quick [name="flow"]')
    adjust(flow)
    units.select_option('L/s')
    value.fill('500')
    tap('Apply')
    expect(flow).to_have_value('1800')
    page.locator('.quick [name="airUnit"]').select_option('CFM')
    adjust(flow)
    expect(units).to_have_value('CFM')
    units.select_option('m³/h')
    tap('Apply')
    assert 'flow=1800' in link.get_attribute('href')

    page.goto(ORIGIN+'/interior-designer/index.html')
    room = page.locator('.interactive [name="room.width"]')
    adjust(room)
    units.select_option('mm')
    expect(popup.get_by_label('Decimal step')).not_to_be_visible()
    value.fill('5250')
    tap('Apply')
    expect(room).to_have_value('5.25')
    assert 'room.width=5.25' in page.locator('.interactive .cta').get_attribute('href')
    assert not errors,errors
    page.close()
    print('Units, steps, cancellation, bounds, preview, handoff and undo passed',width,flush=True)


if __name__=='__main__':
    assert 'adjust-' in (BUILD/'duct-worker.js').read_text()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        for width in (320,390,1280):
            check(browser,width)
        browser.close()
