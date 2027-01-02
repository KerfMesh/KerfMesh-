"""Validate built pages using the local asset fixture."""
import os
from xml.etree import ElementTree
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
    guide=page.locator('#guides')
    for slug in ('kitchen-exhaust-airflow-calculator','blower-selection-calculator'):
        expect(guide.locator('a[href="/'+slug+'/"]')).to_be_visible()
    for group in guide.locator('details').all():
        group.locator('summary').tap()
        expect(group.locator('a').first).to_be_visible()
        assert group.locator('a,summary').evaluate_all('items=>items.every(item=>item.getBoundingClientRect().height>=44)')
        fits()
        group.locator('summary').tap()
    if os.getenv('KM_SHOTS'):
        guide.screenshot(path=os.environ['KM_SHOTS']+'/directory'+str(width)+'.png')
    page.get_by_role('button',name='View all features').click()
    expect(page.locator('dialog')).to_be_visible()
    page.get_by_role('button',name='Close features').click()
    assert not any('/studio-' in u or u.endswith('.wasm') for u in loads)
    paths=[node.text.removeprefix('https://kerfmesh.com/') for node in
           ElementTree.parse(BUILD/'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
    for path in filter(None,paths):
        page.goto(ORIGIN+'/'+path+'index.html')
        expect(page.locator('link[rel="canonical"]')).to_have_attribute('href','https://kerfmesh.com/'+path)
        fits()
        expect(page.locator('h1')).to_be_visible()
        if page.locator('[data-interior]').count():
            expect(page.locator('.interactive output strong')).to_be_visible()
        if page.locator('[data-quick]').count():
            expect(page.locator('.live figure svg[role="img"]')).to_be_visible()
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
        static.get_by_text('More ductwork tools',exact=True).click()
        expect(static.locator('#guides a[href="/duct-sizing-calculator/"]')).to_be_visible()
        static.close()
        for width in (390,320,768,1040,1440):
            check(browser,width)
        browser.close()
