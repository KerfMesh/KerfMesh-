"""Focused interaction checks against hosted output, using the offline workspace fixture."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from field_layout import check_controls
from workspace_panel import ORIGIN, serve


def check(browser, width):
    phone = width < 600
    page = browser.new_page(viewport={'width': width, 'height': 810}, is_mobile=phone, has_touch=phone)
    page.route('**/*', serve)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.set_default_timeout(12000)

    def shot(name):
        if os.getenv('KM_SHOTS'):
            page.screenshot(path=str(Path(os.environ['KM_SHOTS']) / f'{width}-{name}.png'))

    def button(name):
        return page.get_by_role('button', name=name, exact=True)

    def same_row(a, b):
        first, second = a.bounding_box(), b.bounding_box()
        assert abs(first['y']-second['y']) < 1 and first['x'] < second['x'], (first, second)

    def fits():
        assert page.locator('section[data-km-compact]').evaluate('el => el.scrollWidth <= el.clientWidth+1')

    try:
        page.goto(ORIGIN + '/?app=kerfmesh.duct&site=start')
        guide = page.get_by_role('dialog', name='Duct Planner workflow guide')
        expect(guide).to_be_visible()
        expect(guide.get_by_role('heading')).to_have_text('Measure the room')
        button('All steps').click()
        button('4 Sheet example').click()
        expect(guide).to_contain_text('₹5,720')
        guide.get_by_role('button', name='Back', exact=True).click()
        button('Open duct rates').click()
        expect(button('Rates')).to_have_attribute('aria-pressed', 'true')
        button('Resume workflow guide').click()
        expect(guide).to_contain_text('Step 3 of 10')
        button('Skip guide').click()
        page.reload()
        expect(button('Workflow guide')).to_be_visible()
        expect(guide).to_be_hidden()
        directions = page.get_by_role('group', name='First direction')
        directions.wait_for()
        expect(directions.get_by_role('button')).to_have_count(4)
        diameter = page.get_by_role('spinbutton', name='Diameter (mm)', exact=True)
        length = page.get_by_role('spinbutton', name='First pipe length (m)')
        same_row(diameter, length)
        check_controls(diameter.locator('..'))
        fits()
        for direction in ('Back', 'Left', 'Front', 'Right'):
            control = directions.get_by_role('button', name=direction)
            control.click()
            expect(control).to_have_attribute('aria-pressed', 'true')
        button('Increase Diameter').click()
        expect(diameter).to_have_value('275')
        length.fill('1.25')
        length.blur()
        button('Increase First pipe length').click()
        expect(length).to_have_value('1.35')
        directions.evaluate("el => el.scrollIntoView({block:'center'})")
        shot('pipe')
        button('Rectangle').click()
        fits()
        same_row(page.get_by_role('spinbutton', name='Width (mm)', exact=True),
                 page.get_by_role('spinbutton', name='Height (mm)', exact=True))
        button('Square').click()
        same_row(page.get_by_role('spinbutton', name='Side (mm)'), length)
        button('Round pipe').click()
        button('Place first pipe').click()
        expect(directions).not_to_be_visible()
        button('Pipe').click()
        same_row(diameter, page.get_by_role('spinbutton', name='Next pipe length (m)'))
        button('Undo last edit').click()
        expect(directions).to_be_visible()
        button('KerfMesh Assistant').click()
        button('Design summary').click()
        box = page.get_by_role('textbox', name='Design request')
        if phone:
            page.set_viewport_size({'width': width, 'height': 455})
        box.focus()
        expect(box).to_have_css('outline-style', 'none')
        expect(box).to_have_css('font-weight', '400')
        expect(box).to_be_in_viewport()
        shot('chat')
        page.set_viewport_size({'width': width, 'height': 810})
        button('Close assistant').click()
        button('Try shop example').click()
        button('View controls').click()
        bar = page.get_by_role('group', name='3D view controls')
        bar.evaluate("el => el.scrollIntoView({block:'center'})")
        fits()
        same_row(button('Top'), button('Below'))
        same_row(button('Below'), button('Reset view'))
        same_row(button('Remove table'), button('Remove hood and table'))
        shot('view')
        for name in ('Rotate view left', 'Rotate view right', 'Top', 'Below', 'Zoom out', 'Zoom in'):
            button(name).click()
        expect(button('Below')).to_have_attribute('aria-pressed', 'true')
        button('Reset view').click()
        expect(button('Below')).to_have_attribute('aria-pressed', 'false')
        button('Remove table').click()
        button('Add grill table').click()
        expect(button('Remove hood and table')).to_be_visible()
        assert not errors, errors
        print('Passed', width)
    except Exception:
        shot('error')
        print(errors)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        for size in (390, 320, 360, 1280):
            check(browser, size)
        browser.close()
