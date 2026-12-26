"""Offline browser checks for the compiled planner. Run after build:hosted."""
import os
from playwright.sync_api import sync_playwright, expect
from workspace_panel import ORIGIN, serve


def check(browser, width):
    page = browser.new_page(viewport={'width': width, 'height': 825}, has_touch=width<600, is_mobile=width<600)
    page.route('**/*', serve)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    page.goto(ORIGIN + '/?app=kerfmesh.duct&site=shop')
    button = lambda name: page.get_by_role('button', name=name, exact=True)
    try:
        button('Place blower').click()
        expect(page.get_by_label('Side elevation from duct to blower')).to_be_visible()
        button('Wall to roof').click()
        expect(button('Use this plan')).to_be_disabled()
        page.get_by_label('Roof above floor').fill('4')
        expect(button('Use this plan')).to_be_enabled()
        panel = page.locator('section[data-km-compact]')
        assert panel.evaluate('el => el.scrollWidth <= el.clientWidth+1')
        if os.getenv('KM_SHOTS'):
            panel.screenshot(path=f'../fan{width}.png')
        button('Plan').click()
        expect(page.get_by_role('img', name='Dimensioned site drawing with duct, supports and equipment')).to_be_visible()
        button('3D').click()
        expect(panel.locator('canvas').first).to_be_visible()
        button('Use this plan').click()
        expect(button('Edit blower')).to_be_visible()
        expect(panel).to_contain_text('Wall to roof')
        if os.getenv('KM_SHOTS'):
            panel.screenshot(path=f'../mesh{width}.png')
        button('Edit blower').click()
        button('Through roof').click()
        button('Use this plan').click()
        expect(panel).to_contain_text('Through roof')
        button('Edit blower').click()
        button('Outside wall').click()
        button('Use this plan').click()
        expect(panel).to_contain_text('Outside wall')
        button('Edit blower').click()
        button('Remove').click()
        expect(button('Place blower')).to_be_visible()
        assert not errors, errors
        print('Passed',width,flush=True)
    except Exception:
        print(page.locator('body').inner_text()[-950:],errors,flush=True)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        for w in (390,320,1280):
            check(b,w)
        b.close()
