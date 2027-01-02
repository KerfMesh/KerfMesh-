"""Compiled Duct Planner with local fixtures only. No live account or network."""
import json
import os
import re
from playwright.sync_api import expect, sync_playwright
from workspace_panel import ORIGIN, serve


def check(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=790), has_touch=True, is_mobile=width < 600)
    errors, modules = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: modules.append(r.url) if 'NetworkPanel-' in r.url else None)
    page.set_default_timeout(7000)
    page.route('**/*', serve)
    for path in ('session', 'visit', 'save-check'):
        page.route(ORIGIN+'/api/'+path, lambda r: r.fulfill(json=dict(provider='Google', owner=False, member=True)))
    editor = page.get_by_role('region', name='Route preview')
    panel = page.locator('section[data-km-compact]')

    def button(name):
        return page.get_by_role('button', name=name, exact=True)

    def snapshot():
        with page.expect_download() as event:
            button('Save').tap()
        return json.loads(event.value.path().read_bytes())['values']

    def fits():
        assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1')
        assert editor.evaluate('e=>Array.from(e.querySelectorAll("button:not(.km-spin button),.km-spin,input,select")).every(b=>b.offsetHeight>=44)')

    def goto(site):
        page.goto(ORIGIN+'/?app=kerfmesh.duct&site='+site)
        expect(button('Branch / size')).to_be_visible()

    try:
        goto('join')
        assert not modules
        button('Branch / size').tap()
        expect(editor).to_be_visible()
        fits()
        assert modules
        expect(button('Add branch')).to_be_enabled()
        if os.getenv('KM_SHOTS'):
            editor.screenshot(path=os.environ['KM_SHOTS']+'/network-'+str(width)+'.png')
        button('Cancel').tap()
        assert snapshot()['parent1'] == 0
        button('Branch / size').tap()
        button('Add branch').tap()
        expect(editor).to_have_count(0)
        assert snapshot()['parent1'] == 1
        button('Undo').tap()
        assert snapshot()['parent1'] == 0
        button('Redo').tap()
        button('Branch / size').tap()
        button('Y 45°').tap()
        button('Left').tap()
        editor.get_by_label('From start (m)').fill('1.1')
        editor.get_by_label('Diameter (mm)').fill('125')
        expect(button('Add branch')).to_be_enabled()
        button('3D').tap()
        expect(editor.locator('canvas')).to_be_visible()
        button('Add branch').tap()
        saved = snapshot()
        assert saved['kind1'] == 'T' and saved['kind2'] == 'Y' and saved['outlet2'] == 125
        button('Branch / size').tap()
        button('Change size').tap()
        editor.get_by_label('Diameter (mm)').fill('50')
        expect(button('Apply size')).to_be_disabled()
        editor.get_by_label('Diameter (mm)').fill('200')
        fits()
        button('Apply size').tap()
        values = snapshot()
        assert values['size1'] == 200 and values['outlet1'] == 160
        page.get_by_role('button', name=re.compile('^Quote this drawing')).tap()
        review = page.get_by_role('region', name='Quote review')
        expect(review).to_contain_text('Price required · Transition')
        review.locator('summary').tap()
        for field in ['T junction', 'Y junction', 'Transition']:
            inp = review.get_by_label(field, exact=True)
            inp.fill('250')
            inp.blur()
        expect(review.locator('.paper')).to_contain_text('Mixed sizes')
        button('Branch / size').tap()
        button('B1 · T').tap()
        button('Remove B1').tap()
        button('Confirm removal').tap()
        after = snapshot()
        assert after['parent1'] == 0 and after['parent2'] == 1
        goto('detour')
        page.get_by_role('button', name=re.compile('^Blocked · Straight')).tap()
        expect(button('Apply route')).to_be_enabled()
        button('Cancel').tap()
        assert snapshot()['legCount'] == 1
        button('Route around obstacle').tap()
        expect(button('Apply route')).to_be_enabled()
        expect(editor).to_contain_text('Front')
        fits()
        if os.getenv('KM_SHOTS'):
            editor.screenshot(path=os.environ['KM_SHOTS']+'/route-'+str(width)+'.png')
        button('Apply route').tap()
        assert snapshot()['legCount'] == 4
        button('Undo').tap()
        assert snapshot()['legCount'] == 1
        page.get_by_role('group', name='Drawing tools').get_by_role('button', name='Column').tap()
        button('Add beam').tap()
        expect(button('Remove beam')).to_be_visible()
        assert snapshot()['siteBeam'] == 'On'
        goto('network')
        button('Branch / size').tap()
        button('Change size').tap()
        editor.get_by_label('Main span').select_option('2')
        expect(editor.get_by_label('Diameter (mm)')).to_have_value('200')
        button('Inherit previous size').tap()
        button('Apply size').tap()
        restored = snapshot()
        assert restored['size2'] == 0 and restored['outlet2'] == 125
        print('T/Y, resizing, pricing, route, beam and undo passed', width, flush=True)
    finally:
        page.close()
        assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        for w in (320, 390, 1280):
            check(browser, w)
        browser.close()
