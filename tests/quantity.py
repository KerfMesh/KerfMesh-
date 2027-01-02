"""Real inline edits on the built calculators and study, with no network."""
import os
from playwright.sync_api import sync_playwright, expect
from field_layout import check_controls
from workspace_panel import ORIGIN, serve, BUILD


def check(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=830), is_mobile=width<600, has_touch=True)
    errors, loads = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda req: loads.append(req.url))
    page.route('**/*', serve)
    page.set_default_timeout(9000)
    def wrap(field):
        return field.locator('..')
    def switch(field, unit):
        row = wrap(field)
        row.locator('.km-unit').tap()
        row.locator('.km-options').get_by_role('button', name=unit, exact=True).tap()
        expect(field).to_be_visible()
        expect(row.locator('.km-unit')).to_have_text(unit)
    def step(field, direction=0):
        row = wrap(field)
        spin = row.locator('.km-spin')
        assert spin.evaluate('''s => {
          const [up,down] = [...s.children].map(b=>b.getBoundingClientRect())
          return s.offsetHeight>=40 && up.height>=19 && down.height>=19 &&
            Math.abs(up.height-down.height)<1 &&
            Math.abs(up.bottom-down.top)<1 && up.width>=23 && up.x===down.x
        }''')
        spin.locator('button').nth(direction).tap()
    def caret(field,pos):
        field.focus()
        field.evaluate('(el,i)=>el.setSelectionRange(i,i)', pos)
    page.goto(ORIGIN+'/duct-planner/index.html')
    length = page.locator('.quick [name="straightLength"]')
    link = page.locator('.quick .cta')
    expect(length).to_have_value('5')
    initial = link.get_attribute('href')
    assert not any('/adjust-' in u for u in loads)
    check_controls(wrap(length), baseline=44 if width<=440 else 46)
    step(length)
    expect(length).to_have_value('6')
    assert sum('/adjust-' in u for u in loads)==1
    length.fill('5.250')
    caret(length,1)
    step(length)
    expect(length).to_have_value('6.25')
    expect(length).to_be_focused()
    caret(length,3)
    step(length,1)
    expect(length).to_have_value('6.15')
    length.press('End')
    length.press('ArrowUp')
    expect(length).to_have_value('6.16')
    length.fill('9.75')
    caret(length,1)
    step(length)
    expect(length).to_have_value('10.75')
    assert length.evaluate('el=>el.selectionStart') == 2
    length.press('ArrowDown')
    expect(length).to_have_value('9.75')
    up = wrap(length).locator('.km-spin button').first
    up.hover()
    page.mouse.down()
    try:
        page.wait_for_function('el=>Number(el.value)>=11.75',arg=length.element_handle())
    finally:
        page.mouse.up()
    released = length.input_value()
    page.wait_for_timeout(250)
    expect(length).to_have_value(released)
    length.fill('5')
    for unit in ['ft','in','mm','cm','m']:
        switch(length,unit)
    assert link.get_attribute('href')==initial
    expect(length).to_have_value('5')
    length.fill('1001')
    expect(link).to_have_attribute('aria-disabled','true')
    length.fill('1000')
    step(length)
    expect(length).to_have_value('1000')
    switch(length,'cm')
    expect(length).to_have_accessible_name('Length (cm)')
    length.fill('550.1')
    expect(page.locator('.live figure')).to_contain_text('5.501 m')
    assert 'straightLength=5.501' in link.get_attribute('href')
    assert not any('.wasm' in u or '/api/save-check' in u for u in loads)
    assert not page.locator('dialog,.km-adjust').count()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    link.tap()
    group = page.get_by_role('group',name='Parameter groups')
    group.get_by_role('button',name='Length',exact=True).click()
    field = page.locator('.controls input[id$="-straightLength"]')
    expect(field).to_have_value('5.501')
    check_controls(wrap(field))
    caret(field,5)
    step(field,1)
    expect(field).to_have_value('5.500')
    page.get_by_role('button',name='Undo',exact=True).first.click()
    expect(field).to_have_value('5.501')
    page.goto(ORIGIN+'/duct-sizing-calculator/index.html')
    flow = page.locator('.quick [name="flow"]')
    switch(flow,'L/s')
    flow.fill('500')
    assert 'flow=1800' in link.get_attribute('href')
    page.locator('.quick [name="airUnit"]').select_option('CFM')
    expect(wrap(flow).locator('.km-unit')).to_have_text('CFM')
    switch(flow,'m³/h')
    assert 'flow=1800' in link.get_attribute('href')
    page.goto(ORIGIN+'/interior-designer/index.html')
    room = page.locator('.interactive [name="room.width"]')
    switch(room,'mm')
    room.fill('5250')
    assert 'room.width=5.25' in page.locator('.interactive .cta').get_attribute('href')
    step(room)
    expect(room).to_have_value('5251')
    page.locator('.room-controls').get_by_role('button',name='Reset').tap()
    expect(room).to_have_value('5600')
    assert not errors,errors
    page.close()
    print('Inline cursor, bounds, conversion, reset, handoff and undo passed',width,flush=True)


def offline_panel(browser, mode):
    page = browser.new_page(viewport=dict(width=320,height=800),has_touch=True,is_mobile=True)
    page.set_default_timeout(9000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto((BUILD/'sdk-v1'/(mode+'.html')).as_uri())
    width = page.locator('#width')
    expect(width).to_have_value('900')
    row = width.locator('..')
    assert row.bounding_box()['width'] == 126
    assert abs(row.bounding_box()['height']-39.6) < .1
    assert width.evaluate("el=>getComputedStyle(el).textAlign==='right' && getComputedStyle(el).borderTopLeftRadius==='8px'")
    assert row.locator('.km-unit').evaluate("el=>getComputedStyle(el).borderTopRightRadius==='8px'")
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    width.fill('99')
    width.press('Enter')
    expect(width).to_be_focused()
    expect(page.locator('#size')).to_contain_text('900 × 450 mm')
    width.fill('1050')
    row.locator('.km-unit').tap()
    row.get_by_role('button',name='cm',exact=True).tap()
    expect(width).to_have_value('105')
    row.get_by_role('button',name='Increase Width').tap()
    expect(width).to_have_value('106')
    page.locator('#edit').click()
    expect(page.locator('#size')).to_contain_text('1060 × 450 mm')
    page.locator('#undo').click()
    expect(width).to_have_value('90')
    expect(page.locator('#size')).to_contain_text('900 × 450 mm')
    assert not errors,errors
    page.close()
    print('Offline panel entry, validation, conversion and undo passed',mode,flush=True)


if __name__=='__main__':
    assert 'adjust-' in (BUILD/'duct-worker.js').read_text()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        for width in (320,390,1280):
            check(browser,width)
        for mode in ('2d','3d','hybrid'):
            offline_panel(browser,mode)
        browser.close()
