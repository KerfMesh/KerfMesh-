"""Built-site checks with fixture account responses, no network."""
import csv
import io
import json
import os
from xml.etree import ElementTree
from playwright.sync_api import expect, sync_playwright
from workspace_panel import ORIGIN, serve


def check(browser, width):
    page = browser.new_page(viewport=dict(width=width, height=800), has_touch=True, is_mobile=width < 600)
    errors, loads = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: loads.append(r.url))
    page.set_default_timeout(11000)
    page.route('**/*', serve)
    for path in ('session', 'visit', 'save-check'):
        page.route(ORIGIN+'/api/'+path, lambda r: r.fulfill(json=dict(provider='Google', owner=False, member=True)))
    panel = page.locator('section[data-km-compact]')
    shop = page.get_by_role('region', name='Fabrication and cutting')

    def button(name):
        return panel.get_by_role('button', name=name, exact=True)

    def download(name):
        with page.expect_download() as event:
            button(name).tap()
        return event.value.path().read_bytes()

    def fits(name):
        assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1')
        assert shop.evaluate('e=>Array.from(e.querySelectorAll("button:not(.km-spin button),.km-spin,input,select,summary")).every(b=>!b.offsetHeight||b.offsetHeight>=44)')
        if os.getenv('KM_SHOTS'):
            shop.screenshot(path=os.environ['KM_SHOTS']+'/duct-'+name+'-'+str(width)+'.png')

    def change(label, number):
        field = shop.get_by_label(label, exact=True)
        field.fill(str(number))
        field.blur()
        expect(field).to_have_value(str(number))

    try:
        page.goto(ORIGIN+'/?app=kerfmesh.duct&site=air')
        expect(button('Fabrication & cutting')).to_be_visible()
        assert not any('ShopPanel-' in url or 'PdfPanel-' in url for url in loads)
        page.goto(ORIGIN+'/?app=kerfmesh.duct&site=fabrication')
        expect(shop).to_contain_text('26 blanks')
        expect(shop.get_by_role('img', name='Flat drawing · S1')).to_be_visible()
        fits('drawings')
        button('Next blank').tap()
        expect(shop.get_by_role('img', name='Flat drawing · S2', exact=True)).to_be_visible()
        button('Previous blank').tap()
        shop.get_by_text('Bends & seams', exact=True).tap()
        change('Inside radius (mm)', 2)
        expect(shop).to_contain_text('Inside R 2')
        if width == 390:
            with page.expect_download() as saved:
                page.get_by_role('button', name='Save', exact=True).tap()
            assert json.loads(saved.value.path().read_bytes())['values']['shopRadius'] == 2
            page.get_by_role('button', name='Undo', exact=True).tap()
            expect(shop).to_contain_text('Inside R 1')
        else:
            change('Inside radius (mm)', 1)
        shop.get_by_text('Bends & seams', exact=True).tap()
        if width == 390:
            dxf = download('All drawings DXF').decode()
            assert all(layer in dxf for layer in ('BEND_UP', 'SEAM', 'CUT', '$INSUNITS'))
            svg = ElementTree.fromstring(download('All drawings SVG'))
            assert '26 blanks' in ''.join(svg.itertext()) and svg.get('width').endswith('mm')
        button('Cut sheets').tap()
        expect(shop.get_by_role('table', name='Stock comparison')).to_contain_text('Sheets76')
        expect(shop).to_contain_text('Sheet 1 of 6')
        expect(shop.get_by_role('img', name='Cut layout · sheet 1')).to_be_visible()
        fits('sheets')
        button('Next sheet').tap()
        expect(shop).to_contain_text('Sheet 2 of 6')
        if width == 390:
            rows = list(csv.DictReader(io.StringIO(download('Cut CSV').decode())))
            assert len({row['Part ID'] for row in rows}) == len(rows) == 26
            assert {row['Sheet'] for row in rows} == set('123456')
            assert all(float(row['Trim mm']) == 5 and float(row['Kerf mm']) == 2 for row in rows)
            layout = ElementTree.fromstring(download('Cut SVG'))
            assert 'Sheet 6' in ''.join(layout.itertext())
        shop.get_by_text('Sheet settings', exact=True).tap()
        change('Sheet width (mm)', 100)
        expect(shop.get_by_role('alert')).to_be_visible()
        expect(button('Cut CSV')).to_have_count(0)
        expect(button('Cut SVG')).to_have_count(0)
        change('Sheet width (mm)', 1250)
        expect(button('Cut CSV')).to_be_visible()
        fits('stock')
        button('Close').tap()
        button('Fabrication & cutting').tap()
        expect(shop).to_contain_text('26 blanks')
        assert not any('pdf-renderer-' in url or 'pdf.worker' in url for url in loads)
        print('Fabrication, cuts, controls and deferred loading passed', width, flush=True)
    except Exception:
        print((panel.inner_text() if panel.count() else page.locator('body').inner_text())[:850])
        raise
    finally:
        page.close()
        assert not errors, errors


def guest(browser):
    page = browser.new_page(viewport=dict(width=390, height=800), has_touch=True, is_mobile=True)
    page.route('**/*', serve)
    downloads = []
    page.on('download', lambda item: downloads.append(item))
    try:
        page.goto(ORIGIN+'/?app=kerfmesh.duct&feature=hood')
        page.get_by_role('button', name='Fabrication & cutting', exact=True).tap()
        shop = page.get_by_role('region', name='Fabrication and cutting')
        expect(shop).to_contain_text('5 blanks')
        shop.get_by_role('button', name='All drawings DXF').tap()
        expect(page.get_by_role('heading', name='Sign in to save', exact=True)).to_be_visible()
        assert not downloads
        print('Guest hood preview and account gate passed', flush=True)
    finally:
        page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        try:
            for size in (390, 320, 1280):
                check(browser, size)
            guest(browser)
        finally:
            browser.close()
