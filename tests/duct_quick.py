"""No network. Run after npm run build with the hosted or packaged client."""
import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
from workspace_panel import ORIGIN, serve

CASES = [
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
    page.route('**/*', serve)
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), page.url

    for slug, name, value, expected, group in CASES:
        loads.clear()
        page.goto(ORIGIN+'/'+slug+'/index.html')
        card = page.locator('.quick')
        link = card.get_by_role('link')
        result = card.locator('output strong')
        expect(result).to_be_visible()
        fits()
        scripts = [s for s in loads if s.endswith('.js')]
        assert len(scripts)==1 and 'calculator-page-' in scripts[0], scripts
        assert not any('/api/' in s or '.wasm' in s for s in loads)
        assert card.locator('input:visible,select:visible').evaluate_all(
            'els => els.every(el => el.getBoundingClientRect().height >= 44)')
        def field(key):
            return card.locator('[name="'+key+'"]')
        if slug=='duct-area-calculator':
            field('profile').select_option('Round sheet')
            expect(field('ductWidth')).to_be_hidden()
        if name=='flow':
            field('airUnit').select_option('CFM')
            expect(result).to_have_text('6.63 m/s')
        if name=='metal':
            field('rateBasis').select_option('Per kg')
            expect(field('areaRate')).to_be_hidden()
        before = result.inner_text()
        field(name).fill('')
        expect(card.locator('a')).to_have_attribute('aria-disabled','true')
        assert card.locator('a').get_attribute('href') is None
        field(name).fill(value)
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
        link.tap()
        expect(page.locator('.numbers').get_by_text(expected,exact=True)).to_be_visible()
        assert not any('calc=' in urlparse(url).query or '/api/save-check' in url for url in loads)
        expect(page.locator('dialog[open]')).to_have_count(0)
        groups=page.get_by_role('group',name='Parameter groups')
        groups.get_by_role('button',name=group,exact=True).click()
        editor=page.locator('.controls input[id$="-'+name+'"]')
        if name=='flow':
            assert abs(float(editor.input_value()) - 500*60*.3048**3) < 1e-6
        else:
            expect(editor).to_have_value(value)
        assert not errors,errors
        print(width,slug,expected,flush=True)
    page.goto(ORIGIN+'/duct-area-calculator/index.html')
    page.locator('.quick input[name="ductWidth"]').fill('0')
    expect(page.locator('.quick output')).to_contain_text('between')
    page.get_by_role('button',name='Reset').tap()
    expect(page.locator('.quick output strong')).to_have_text('6.500 m²')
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
