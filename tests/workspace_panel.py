"""Run with Python Playwright after npm run build. No external requests."""
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright
from field_layout import check_controls

BUILD = Path(os.getenv('KM_CLIENT', 'hosted')).resolve()
ORIGIN = 'http://localhost:5439'


def serve(route):
    url = urlparse(route.request.url)
    if url.netloc != 'localhost:5439':
        return route.abort()
    if url.path == '/api/agent':
        assert route.request.method == 'GET'
        return route.fulfill(json={'providers': [], 'limit': 10, 'remaining': 10, 'signedIn': False})
    if url.path.startswith('/api/'):
        return route.fulfill(json={'provider': None, 'member': False, 'owner': False})
    if url.path == '/':
        shell = (BUILD / 'index.html').read_text().replace('<html lang="en">', '<html lang="en" data-km-service>')
        return route.fulfill(content_type='text/html', body=shell)
    file = (BUILD / url.path[1:]).resolve()
    if not file.is_relative_to(BUILD) or not file.is_file():
        return route.abort()
    return route.fulfill(path=file)


def assistant(page, app, width, capture, fits):
    launch = page.get_by_role('button', name='KerfMesh Assistant')
    dialog = page.get_by_role('dialog', name='KerfMesh Assistant')
    launch.wait_for()
    position = launch.bounding_box()
    assert position['x'] > width-85 and position['y'] > 725

    def action(name):
        return dialog.get_by_role('button', name=name, exact=True)

    if width < 600:
        if app == 'duct':
            last_action = page.locator('.studyActions .action').last
        else:
            last_action = page.locator('.inspector .sections button').last
        rect = last_action.bounding_box()
        assert rect['x'] + rect['width'] <= position['x']
    launch.click()
    expect(action('Agent')).to_have_attribute('aria-pressed', 'true')
    fits(dialog)
    fits(dialog.locator('.agentFeed'))
    capture('assistant')
    action('Design summary').click()
    expect(dialog).to_contain_text('Room estimate' if app == 'interior' else 'Estimate')
    capture('insights')
    action('New request').click()
    action('What is the room width?' if app == 'interior' else 'What is the diameter?').click()
    request = dialog.get_by_role('textbox')
    request.fill('Increase it by 10 cm' if app == 'interior' else 'Increase it by 25 mm')
    action('Ask').click()
    expect(dialog).to_contain_text('5.7 m' if app == 'interior' else '275 mm')
    capture('proposed')
    action('Apply changes').click()
    expect(dialog).not_to_be_visible()
    launch.click()
    action('History').click()
    expect(dialog).to_contain_text('Applied')
    expect(dialog.locator('details')).to_have_count(3)
    capture('history')
    action('Clear history').click()
    expect(dialog).to_contain_text('No activity yet')
    action('Back to assistant').click()
    action('Command').click()
    request.fill('budget 185000' if app == 'interior' else 'diameter 300 mm')
    action('Preview').click()
    expect(action('Apply changes')).to_be_visible()
    action('Edit command').click()
    action('Close assistant').click()
    page.locator('[data-km-toolbar]').first.get_by_role('button', name='Undo design' if app == 'interior' else 'Undo', exact=True).click()


def check(browser, app, width):
    phone = width < 600
    page = browser.new_page(viewport={'width': width, 'height': 810}, is_mobile=phone, has_touch=phone)
    page.set_default_timeout(30000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('**/*', serve)
    page.goto(ORIGIN + '/?app=kerfmesh.' + app)
    panel = page.get_by_role('dialog', name='KerfMesh workspace')
    toolbar = page.locator('[data-km-toolbar]').first

    def capture(name):
        if os.getenv('KM_SHOTS'):
            page.screenshot(path=str(Path(os.environ['KM_SHOTS']) / f'{app}-{width}-{name}.png'))

    def button(name):
        return panel.get_by_role('button', name=name, exact=True)

    def fits(element):
        assert element.evaluate('el => el.scrollWidth <= el.clientWidth+1'), (app, width, element)

    try:
        page.get_by_role('button', name='KerfMesh Assistant').wait_for()
        if app == 'duct':
            page.get_by_role('button', name='Skip guide', exact=True).click()
        fits(toolbar)
        capture('toolbar')
        assistant(page, app, width, capture, fits)
        capture('workspace')
        if phone:
            opener = page.get_by_role('button', name='Expand tools' if app == 'interior' else 'Edit dimensions & rates')
            opener.click()
            controls = page.locator('.inspector .options' if app == 'interior' else '.controls .controlBody')
            fits(controls)
            capture('settings')
            page.get_by_role('button', name='Collapse tools' if app == 'interior' else 'Hide settings').click()
        toolbar.get_by_role('button', name='Inputs', exact=True).click()
        panel.wait_for()
        expect(button('All inputs')).to_have_attribute('aria-pressed', 'true')
        if app == 'interior':
            button('Dark workspace panels').click()
        if not phone:
            button('Dock').click()
            expect(button('Float')).to_be_visible()
        search = panel.get_by_role('searchbox')
        if phone:
            expect(search).not_to_be_focused()
        for selector in ['.switcher', '.scroll', '.filters', '.bottom']:
            fits(panel.locator(selector))
        capture('panel')
        button('Collapse all').click()
        expect(panel.locator('.field').first).not_to_be_visible()
        button('Expand all').click()
        expect(panel.locator('.field').first).to_be_visible()
        if app == 'interior':
            toggle = panel.get_by_role('switch', name='Openings', exact=True)
            initial = toggle.is_checked()
            toggle.click()
            expect(panel.locator('.review')).to_contain_text('Openings')
            button('Cancel').click()
            assert toggle.is_checked() == initial
        key, label, value = ('room.width', 'Width', '6') if app == 'interior' else ('diameter', 'Diameter', '315')
        search.fill(label)
        field = panel.locator(f'[id="km-{key}"]')
        old = field.input_value()
        row = panel.locator('.field').filter(has=page.locator(f'[id="km-{key}"]'))
        row.locator('.pin').click()
        button('Pinned').click()
        expect(field).to_be_visible()
        check_controls(field.locator('..'))
        field.fill('-1')
        expect(panel.locator('.bottom .go')).to_be_disabled()
        field.fill(value)
        capture('review')
        panel.locator('.bottom .go').click()
        expect(panel.locator('.review')).to_have_count(0)
        expect(field).to_have_value(value)
        button('Undo').click()
        expect(field).to_have_value(old)
        button('Redo').click()
        expect(field).to_have_value(value)
        button('Apps').click()
        expect(panel.get_by_role('heading', name='Apps and add-ins')).to_be_visible()
        fits(panel.locator('.scroll'))
        button('Library').click()
        if app == 'interior':
            pager = panel.get_by_role('navigation', name='Component pages')
            pager.wait_for()
            assert pager.bounding_box()['y'] > search.bounding_box()['y'] + search.bounding_box()['height']
            button('Next').click()
            button('Grid view').click()
            fits(panel.locator('.scroll'))
            capture('library')
        else:
            expect(button('Browse apps')).to_be_visible()
            expect(search).not_to_be_visible()
        button('Inputs').click()
        search.fill(label)
        row.locator('button[aria-label^="Locate"]').click()
        expect(panel).not_to_be_visible()
        assert not errors, errors
        print(app, width, 'passed', flush=True)
    except Exception:
        capture('failure')
        print(errors, flush=True)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        for width in (390, 320, 1280):
            for app in ('interior', 'duct'):
                check(browser, app, width)
        browser.close()
