"""Local hosted bundle only. Never contacts an account or a share target."""
import os
import re
from playwright.sync_api import expect, sync_playwright
from workspace_panel import ORIGIN, serve


def check(browser, width, scenario, member=True):
    page = browser.new_page(viewport=dict(width=width, height=740), has_touch=True, is_mobile=width < 600)
    errors, downloads, modules = [], [], []
    page.set_default_timeout(7000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda req: modules.append(req.url) if 'QuotePanel-' in req.url else None)
    page.on('download', lambda d: downloads.append(d))
    page.route('**/*', serve)
    if member:
        for path in ('session', 'visit', 'save-check'):
            page.route(ORIGIN+'/api/'+path, lambda r: r.fulfill(json=dict(provider='Google', owner=False, member=True)))
    if width == 390:
        page.add_init_script("""Object.defineProperties(navigator,{
          canShare:{value:data=>data.files.length===1},
          share:{value:async data=>{window.shared=data.files[0].type}}
        })""")
    else:
        page.add_init_script("Object.defineProperty(navigator,'canShare',{value:undefined})")
    try:
        page.goto(ORIGIN+'/?app=kerfmesh.duct&'+scenario)
        quick = scenario == 'feature=sheet-cost'
        toggle = page.get_by_role('button', name=re.compile('^Quick price' if quick else '^Quote this drawing'))
        if scenario == 'site=blower':
            expect(toggle).to_have_count(0)
            page.get_by_role('button', name='Use this plan', exact=True).tap()
        expect(toggle).to_be_visible()
        assert not modules
        toggle.tap()
        q = page.get_by_role('region', name='Quote review')
        expect(q).to_be_visible()
        assert modules
        assert q.evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1')
        download = q.get_by_role('button', name='Download PDF')
        if scenario == 'site=blower':
            expect(q).to_contain_text('Price required')
            expect(download).to_have_count(0)
        elif not member:
            download.tap()
            expect(page.get_by_role('heading', name='Sign in to save', exact=True)).to_be_visible()
            assert not downloads
        else:
            def change(label, value):
                field = q.get_by_label(label, exact=True)
                field.fill(value)
                field.blur()
            change('Business name', 'Pune Sheet Works')
            expect(q.locator('strong')).to_have_text('Pune Sheet Works')
            if quick:
                change('Gross margin', '20')
                change('Sales tax', '18')
                expect(q.locator('.total')).to_contain_text('₹8,437.00')
                change('Length', '7')
                expect(q.locator('.total')).to_contain_text('₹11,811.80')
                change('Supplier rate', '0')
                expect(download).to_have_count(0)
                change('Supplier rate', '800')
            else:
                expect(q.locator('.total')).to_contain_text('₹10,452.31')
                expect(q.locator('.paper')).to_contain_text('4 each')
                expect(q.locator('.paper')).to_contain_text('5 each')
            assert download.bounding_box()['height'] >= 44
            share = q.get_by_role('button', name='Share PDF')
            with page.expect_download() as result:
                (download if width == 390 else share).tap()
            data = result.value.path().read_bytes()
            assert data.startswith(b'%PDF-1.4') and data.endswith(b'%%EOF\n')
            assert data[int(data.split(b'startxref\n')[1].splitlines()[0]):].startswith(b'xref')
            if width == 390:
                share.tap()
                page.wait_for_function("window.shared === 'application/pdf'")
                assert len(downloads) == 1
            else:
                expect(q).to_contain_text('Attach the downloaded PDF')
        print('Quote passed', width, scenario, member)
    finally:
        page.close()
        assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        check(browser, 390, 'site=shop')
        check(browser, 320, 'feature=sheet-cost')
        check(browser, 1280, 'site=blower')
        check(browser, 390, 'site=shop', False)
        browser.close()
