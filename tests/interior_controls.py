"""Offline Interior Designer controls. Run after npm run build using Playwright."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from field_layout import check_controls
from workspace_panel import ORIGIN, serve


def check(browser, width, height):
    mobile = width < 900
    page = browser.new_page(viewport={'width': width, 'height': height}, is_mobile=mobile, has_touch=mobile)
    page.route('**/*', serve)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(20000)
    panel = page.locator('.interior .inspector')
    options = panel.locator('.options')

    def shot(name):
        if os.getenv('KM_SHOTS'):
            page.screenshot(path=str(Path(os.environ['KM_SHOTS']) / f'{width}-{name}.png'))

    def fits():
        assert options.evaluate('el => el.scrollWidth <= el.clientWidth+1'), options.evaluate('el => [el.scrollWidth,el.clientWidth]')
        assert panel.evaluate('el => el.scrollWidth <= el.clientWidth+1')
        assert not options.locator('.propertyGrid button,.propertyGrid label').evaluate_all(
            'nodes => nodes.some(el => el.scrollWidth > el.clientWidth+2)')

    def button(name):
        return panel.get_by_role('button', name=name, exact=True)

    def choice(group, item):
        return panel.get_by_role('group', name=group, exact=True).get_by_role('button', name=item, exact=True)

    def field(key):
        return options.locator(f'[data-field="{key}"]')

    def row(*keys):
        rects = [field(key).bounding_box() for key in keys]
        assert all(abs(a['y'] - b['y']) < 1 and a['x'] < b['x'] for a, b in zip(rects, rects[1:])), rects

    def centre(el):
        el.evaluate("el => el.scrollIntoView({block:'center'})")

    try:
        page.goto(ORIGIN + '/?app=kerfmesh.interior')
        panel.wait_for()
        if mobile and height > 520:
            button('Expand tools').click()
        field('sideboard.width').wait_for()
        if height > 520:
            row('sideboard.width','sideboard.depth','sideboard.height')
            row('sideboard.x','sideboard.z','sideboard.rotation')
        fits()
        shot('furniture')
        choice('Finish','Oak').click()
        expect(choice('Finish','Oak')).to_have_attribute('aria-pressed','true')
        choice('Rotation snap','45°').click()
        centre(choice('Finish','Oak'))
        shot('finish')
        button('Apply changes').click()
        expect(panel.locator('.pending')).to_have_count(0)
        expect(choice('Finish','Oak')).to_have_attribute('aria-pressed','true')
        page.get_by_role('button', name='Undo design').click()
        expect(choice('Finish','Walnut')).to_have_attribute('aria-pressed','true')
        expect(choice('Rotation snap','15°')).to_have_attribute('aria-pressed','true')
        panel.locator('.objectStrip button').first.click()
        field('room.width').wait_for()
        check_controls(field('room.width').locator('..'))
        if height > 520:
            row('room.width','room.depth','room.height')
        fits()
        shot('room')
        choice('Floor plan','Offset column').click()
        row('room.cutWidth','room.cutDepth')
        row('room.cutX','room.cutZ')
        centre(choice('Floor plan','Offset column'))
        shot('floor')
        button('Cancel').click()
        expect(field('room.cutWidth')).to_have_count(0)
        choice('Opening type','Window only').click()
        expect(field('room.doorWidth')).to_have_count(0)
        row('room.windowWidth','room.windowHeight')
        choice('Opening type','Both').click()
        choice('Door hinge','Right').click()
        centre(choice('Door hinge','Right'))
        shot('door')
        button('Cancel').click()
        field('room.width').fill('1')
        expect(button('Apply changes')).to_be_disabled()
        field('room.width').fill('6')
        field('room.height').fill('3')
        expect(button('Apply changes')).to_be_enabled()
        button('Apply changes').click()
        expect(field('room.width')).to_have_value('6')
        expect(field('room.height')).to_have_value('3')
        panel.locator('.objectStrip button').filter(has_text='Sofa').click()
        button('Physics').click()
        field('lounge.mass').wait_for()
        row('lounge.mass','lounge.friction')
        centre(field('lounge.pushForce'))
        fits()
        shot('physics')
        button('Budget').click()
        field('budget').wait_for()
        row('budget','waste')
        centre(field('delivery'))
        fits()
        shot('budget')
        options.get_by_role('button',name='Edit rates').click()
        row('prices.Ply 18 mm','prices.Walnut')
        fits()
        assert not errors, errors
        print('Passed',width,height)
    except Exception:
        shot('error')
        print(errors)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        for size in [(800,390),(1280,850),(390,810),(320,670),(360,780)]:
            check(browser,*size)
        browser.close()
