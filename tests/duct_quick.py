"""No network. Run after npm run build with the hosted or packaged client."""
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
from field_layout import check_controls
from workspace_panel import ORIGIN, serve, BUILD

CASES = [
    ('kitchen-exhaust-airflow-calculator', 'hoodLength', '2200', '1980 m³/h', 'Air'),
    ('blower-selection-calculator', 'staticPa', '120', 'STXD 12 · 1500 rpm', 'Air'),
    ('duct-planner', 'ductWidth', '600', '8.500 m²', 'Section'),
    ('duct-area-calculator', 'diameter', '320', '5.027 m²', 'Section'),
    ('duct-sizing-calculator', 'flow', '500', '7.51 m/s', 'Air'),
    ('sheet-metal-cost-calculator', 'metal', '100', '₹4,490.20', 'Rates'),
    ('exhaust-hood-designer', 'hoodLength', '3100', '₹4,563.14', 'Hood'),
    ('ductwork-estimation-software', 'pipeMetres', '4', '₹6,930.00', 'Mixed run'),
]

def check(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=840), is_mobile=width<600, has_touch=True)
    page.set_default_timeout(10000)
    errors, loads = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda req: loads.append(req.url))
    events = []
    def fixture(route):
        path = urlparse(route.request.url).path
        if path == '/api/acquisition':
            events.append(route.request.headers)
        if path == '/blower-selection-calculator/':
            return route.fulfill(path=BUILD/'blower-selection-calculator/index.html')
        return serve(route)
    page.route('**/*', fixture)
    def launch(link):
        if hosted:
            with page.expect_request(ORIGIN+'/api/acquisition'):
                link.tap()
        else:
            link.tap()
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), page.url

    for slug, name, value, expected, group in CASES:
        loads.clear()
        events.clear()
        page.goto(ORIGIN+'/'+slug+'/index.html',referer='https://www.google.co.in/search?q=private')
        hosted = page.locator('script[data-km-acquisition]').count()
        card = page.locator('.quick')
        link = card.locator('.cta')
        result = card.locator('output strong')
        expect(result).to_be_visible()
        figure = page.locator('.hero.live figure')
        svg = figure.get_by_role('img')
        expect(svg).to_be_visible()
        assert svg.get_attribute('aria-label')
        expect(figure).to_contain_text('Live')
        if width<600:
            assert figure.bounding_box()['y'] < card.bounding_box()['y']
        def drawing():
            return figure.locator('svg').evaluate('el => el.outerHTML')
        original = drawing()
        fits()
        scripts = [s for s in loads if s.endswith('.js')]
        assert len(scripts)==1 and 'calculator-page-' in scripts[0], scripts
        assert not any(('/api/' in s and not s.endswith('/api/acquisition')) or '.wasm' in s for s in loads)
        if hosted:
            assert len(events)==1 and events[0]['x-kerfmesh-page']==slug
            assert events[0]['x-kerfmesh-source']=='google' and events[0]['origin']==ORIGIN
            assert 'private' not in str(events[0]) and 'cookie' not in events[0]
        check_controls(card, 'input:visible,select:visible,.km-spin:visible,.km-unit:visible', baseline=44 if width<=440 else 46)
        def field(key):
            return card.locator('[name="'+key+'"]')
        if slug=='duct-area-calculator':
            field('profile').select_option('Round sheet')
            expect(field('ductWidth')).to_be_hidden()
        if name=='flow':
            field('airUnit').select_option('CFM')
            expect(result).to_have_text('6.63 m/s')
        if name in ('metal','pipeMetres'):
            option = field('waste' if name=='metal' else 'fabrication')
            expect(option).to_be_hidden()
            card.locator('summary').tap()
            saved = option.input_value()
            option.fill('25')
            expect(svg).to_contain_text('25% extra' if name=='metal' else '₹25.00')
            assert drawing()!=original
            option.fill(saved)
            expect(svg).to_be_visible()
            assert drawing()==original
            card.locator('summary').tap()
        if name=='metal':
            field('rateBasis').select_option('Per kg')
            expect(field('areaRate')).to_be_hidden()
        if name=='staticPa':
            field(name).fill('1000')
            expect(result).to_have_text('No match')
            expect(svg).not_to_contain_text('Operating')
            field(name).fill('100')
            expect(result).to_have_text('STXD 10 · 1600 rpm')
        before = result.inner_text()
        field(name).fill('')
        expect(link).to_have_attribute('aria-disabled','true')
        expect(figure).to_contain_text('Paused')
        expect(svg).to_have_count(0)
        assert link.get_attribute('href') is None
        field(name).fill(value)
        expect(figure).to_contain_text('Live')
        expect(svg).to_be_visible()
        if name!='metal':
            assert drawing()!=original,slug
        expect(result).not_to_have_text(before)
        expect(result).to_have_text(expected)
        if name=='flow':
            for unit in ('m³/h','CFM'):
                field('airUnit').select_option(unit)
                expect(result).to_have_text(expected)
            expect(field('flow')).to_have_value('500')
        expected = result.inner_text().replace(',','')
        fits()
        if os.getenv('KM_SHOTS'):
            page.screenshot(path=os.environ['KM_SHOTS']+'/'+slug+str(width)+'.png')
        assert '#calc=' in link.get_attribute('href')
        launch(link)
        air = slug in ('kitchen-exhaust-airflow-calculator','blower-selection-calculator')
        if air:
            expect(page.locator('.basis')).to_contain_text('2200 mm' if name=='hoodLength' else '120 Pa static')
        else:
            expect(page.locator('.numbers').get_by_text(expected,exact=True)).to_be_visible()
        if hosted:
            assert len(events)==2 and events[1]['x-kerfmesh-app']=='kerfmesh.duct',events
            assert events[1]['x-kerfmesh-page']==slug and events[1]['referer']==ORIGIN+'/'
        assert not any('calc=' in urlparse(url).query or '/api/save-check' in url for url in loads)
        expect(page.locator('dialog[open]')).to_have_count(0)
        groups=page.get_by_role('group',name='Parameter groups')
        groups.get_by_role('button',name=group,exact=True).click()
        editor=page.locator('.controls input[id$="-'+name+'"]')
        if air:
            expect(page.locator('.controls input[id$="-flow"]')).to_have_value('1980' if name=='hoodLength' else '1800')
        elif name=='flow':
            assert abs(float(editor.input_value()) - 500*60*.3048**3) < 1e-6
        else:
            expect(editor).to_have_value(value)
        assert not errors,errors
        print(width,slug,expected,flush=True)
    events.clear()
    page.goto(ORIGIN+'/kitchen-exhaust-airflow-calculator/index.html',referer='https://www.bing.com/search')
    page.locator('[name="exhaustRate"]').fill('275')
    page.locator('.quick .compare').tap()
    expect(page.locator('[name="flow"]')).to_have_value('1980')
    expect(page.locator('.quick output strong')).to_have_text('STXD 12 · 1500 rpm')
    launch(page.locator('.quick .cta'))
    expect(page.locator('.basis')).to_contain_text('1980 m³/h')
    if hosted:
        assert len(events)==2 and all(e['x-kerfmesh-source']=='bing' and
            e['x-kerfmesh-page']=='kitchen-exhaust-airflow-calculator' for e in events),events
    page.goto(ORIGIN+'/duct-area-calculator/index.html')
    page.locator('.quick input[name="ductWidth"]').fill('0')
    expect(page.locator('.quick output')).to_contain_text('between')
    page.get_by_role('button',name='Reset').tap()
    expect(page.locator('.quick output strong')).to_have_text('6.500 m²')
    expect(page.locator('.hero.live figure').get_by_role('img')).to_contain_text('1300 mm blank')
    assert not errors,errors
    page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        static=browser.new_page(java_script_enabled=False)
        static.route('**/*',serve)
        static.goto(ORIGIN+'/duct-area-calculator/index.html')
        expect(static.locator('.hero .cta')).to_be_visible()
        static.close()
        for width in (320,390,1280):
            check(browser,width)
        browser.close()
