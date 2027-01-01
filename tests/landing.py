"""Validate built pages using the local asset fixture."""
import os
from playwright.sync_api import sync_playwright,expect
from workspace_panel import serve,ORIGIN,BUILD

def check(browser,width):
    page=browser.new_page(viewport=dict(width=width,height=860),is_mobile=width<600,has_touch=True,reduced_motion='reduce')
    errors,loads=[],[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('request',lambda r: loads.append(r.url))
    page.route('**/*',serve)
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),page.url
    page.goto(ORIGIN+'/')
    expect(page.get_by_label('Play rotor animation')).to_be_visible()
    fits()
    if os.getenv('KM_SHOTS'):
        page.screenshot(path=os.environ['KM_SHOTS']+'/hero'+str(width)+'.png')
    page.locator('#engine').scroll_into_view_if_needed()
    for mode in ['mesh','cut','face']:
        page.locator('[data-view='+mode+']').tap()
        expect(page.locator('[data-note='+mode+']')).to_be_visible()
        expect(page.locator('.flange')).to_have_attribute('data-mode',mode)
        if mode=='mesh' and os.getenv('KM_SHOTS'):
            page.locator('#engine').screenshot(path=os.environ['KM_SHOTS']+'/engine'+str(width)+'.png')
    page.get_by_role('button',name='View all features').click()
    expect(page.locator('dialog')).to_be_visible()
    page.get_by_role('button',name='Close features').click()
    assert not any('/studio-' in u or u.endswith('.wasm') for u in loads)
    for path in ['3d-engine','step-file-viewer','assembly-motion','duct-fabrication']:
        page.goto(ORIGIN+'/'+path+'/index.html')
        fits()
        expect(page.locator('h1')).to_be_visible()
    page.goto(ORIGIN+'/?app=kerfmesh.duct&site=start')
    expect(page.locator('[data-km-compact]')).to_be_visible(timeout=12000)
    expect(page.locator('#landing-style,#engine')).to_have_count(0)
    assert not errors,errors
    page.close()
    print('Landing and workspace passed',width,flush=True)

if __name__=='__main__':
    html=(BUILD/'index.html').read_text()
    assert html.count('<h1>')==1 and 'KerfMesh 3D engine' in html
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        static=browser.new_page(java_script_enabled=False)
        static.route('**/*',serve)
        static.goto(ORIGIN+'/')
        expect(static.locator('h1')).to_be_visible()
        expect(static.locator('a[href="/3d-engine/"]').first).to_be_visible()
        static.close()
        for width in (390,320,768,1040,1440):
            check(browser,width)
        browser.close()
