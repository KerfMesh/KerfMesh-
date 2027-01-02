"""Guest guide to editable room, offline against a built or packaged client."""
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
from workspace_panel import ORIGIN, serve

CASES = [
    ('interior-designer', 'room.width', '5', '22 m²'),
    ('free-3d-room-planner', 'room.depth', '3', '16.8 m²'),
    ('2d-floor-plan-creator', 'room.height', '3', '53.27 m²'),
    ('interior-design-cost-calculator', 'labor', '10500', '₹1,27,361.78'),
    ('virtual-furniture-placement', 'sofa.depth', '2.8', '80 cm'),
    ('wardrobe-design-software', 'wardrobe.width', '1.8', '190 cm'),
    ('kitchen-design-planner', 'island.depth', '1.1', '134 cm'),
]

def check(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=840), is_mobile=width<600, has_touch=True)
    page.set_default_timeout(12000)
    errors, requests, events = [], [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: requests.append(request.url))

    def fixture(route):
        if urlparse(route.request.url).path == '/api/acquisition':
            events.append(route.request.headers)
        return serve(route)

    page.route('**/*', fixture)
    card = page.locator('.interactive')
    link = card.locator('.cta')
    panel = page.locator('.interior .inspector')
    for slug, name, value, result in CASES:
        events.clear()
        requests.clear()
        page.goto(ORIGIN+'/'+slug+'/index.html',referer='https://www.google.co.in/search?q=private')
        hosted = page.locator('script[data-km-acquisition]').count()
        expect(card.locator('output strong')).to_be_visible()
        scripts = [url for url in requests if url.endswith('.js')]
        assert len(scripts)==1 and 'interior-calculator-' in scripts[0], scripts
        assert card.locator('input, button:not(.km-spin button),.km-spin, .cta').evaluate_all(
            'nodes => nodes.every(n=>n.getBoundingClientRect().height>=44)')
        field = card.locator(f'[name="{name}"]')
        original = field.input_value()
        field.fill('-1')
        expect(link).to_have_attribute('aria-disabled','true')
        assert link.get_attribute('href') is None
        card.get_by_role('button',name='Reset').tap()
        expect(field).to_have_value(original)
        field.fill(value)
        expect(card.locator('output')).to_contain_text(result)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        assert not any('.wasm' in url or ('/api/' in url and not url.endswith('/api/acquisition')) for url in requests)
        href = urlparse(link.get_attribute('href'))
        assert 'app=kerfmesh.interior' in href.query and name+'='+value in href.fragment
        assert name not in href.query
        if os.getenv('KM_SHOTS'):
            page.screenshot(path=os.environ['KM_SHOTS']+'/'+slug+str(width)+'.png')
        if hosted:
            with page.expect_request(ORIGIN+'/api/acquisition'):
                link.tap()
        else:
            link.tap()
        panel.wait_for()
        expect(page.locator('dialog[open]')).to_have_count(0)
        assert not any('calc=' in urlparse(url).query or '/api/save-check' in url for url in requests)
        if hosted:
            assert len(events)==2 and events[1]['x-kerfmesh-app']=='kerfmesh.interior',events
            assert all(e['x-kerfmesh-page']==slug and e['x-kerfmesh-source']=='google' and
                       'private' not in str(e) and 'calc=' not in str(e) for e in events)
        if name=='sofa.depth':
            page.get_by_role('button',name='Place',exact=True).tap()
        if name=='labor':
            expect(panel.locator('.summary')).to_contain_text(result)
        expand = panel.get_by_role('button',name='Expand tools')
        if expand.is_visible():
            expand.tap()
        if name.startswith('room.'):
            panel.locator('.objectStrip button').first.click()
        expect(panel.locator(f'[data-field="{name}"]')).to_have_value(value)
        if name=='island.depth':
            expect(panel.locator('.objectStrip button')).to_have_count(6)
        assert not errors,errors
        print(width,slug,result,flush=True)
    page.locator('.interior .paper').click()
    expect(page.get_by_role('heading',name='Sign in to save')).to_be_visible()
    page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        static = browser.new_page(java_script_enabled=False)
        static.route('**/*',serve)
        for slug,*_ in CASES:
            static.goto(ORIGIN+'/'+slug+'/index.html')
            expect(static.locator('.hero .cta')).to_be_visible()
            expect(static.locator('.hero svg')).to_be_visible()
        static.close()
        for width in (320,390,1280):
            check(browser,width)
        browser.close()
