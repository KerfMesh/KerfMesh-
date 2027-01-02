"""Offline touch regression for PDF import, calibration and drawing alignment."""
import os
import re
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from workspace_panel import ORIGIN, serve


def local_pdf():
    """A private single-page vector plan without fonts or network resources."""
    stream = b'2 w 60 50 480 300 re S 300 50 m 300 350 l S\n'
    objects = [
        b'<< /Type /Catalog /Pages 2 0 R >>',
        b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 400] /Resources << >> /Contents 4 0 R >>',
        b'<< /Length %d >>\nstream\n' % len(stream) + stream + b'endstream',
    ]
    pdf = bytearray(b'%PDF-1.4\n%\xf1\xf2\xf3\xf4\n')
    offsets = []
    for index, obj in enumerate(objects, 1):
        offsets.append(len(pdf))
        pdf.extend(b'%d 0 obj\n' % index + obj + b'\nendobj\n')
    start = len(pdf)
    count = len(objects) + 1
    pdf.extend(b'xref\n0 %d\n0000000000 65535 f \n' % count)
    for offset in offsets:
        pdf.extend(b'%010d 00000 n \n' % offset)
    pdf.extend(b'trailer\n<< /Root 1 0 R /Size %d >>\nstartxref\n%d\n%%%%EOF\n' % (count, start))
    return bytes(pdf)


def check(browser, width=390):
    page = browser.new_page(viewport=dict(width=width, height=844), has_touch=True, is_mobile=width < 600)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r))
    page.set_default_timeout(15000)
    page.route('**/*', serve)
    for path in ('session', 'visit', 'save-check'):
        page.route(ORIGIN+'/api/'+path, lambda r: r.fulfill(json=dict(provider='Google', owner=False, member=True)))
    panel = page.locator('section[data-km-compact]')
    sheet = panel.locator('svg[aria-label="Calibrate PDF plan"]')
    raster = sheet.locator('image')
    floor = panel.locator('image[aria-label="PDF floor plan"]')

    def button(label):
        return panel.get_by_role('button', name=label, exact=True)

    def upload(data):
        with page.expect_file_chooser() as event:
            button('Choose PDF').tap()
        chooser = event.value
        assert 'pdf' in chooser.element.get_attribute('accept').lower()
        chooser.set_files(dict(name='private-room-test.pdf', mimeType='application/pdf', buffer=data))

    def fits():
        assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1')
        assert panel.locator('section[aria-label="Page calibration"]').evaluate(
            'e=>Array.from(e.querySelectorAll("button:not(.km-spin button),.km-spin,input")).every(b=>b.offsetHeight>=44)')

    def tap(x, y):
        # Fractions refer to the page, independent of zoom or portrait margins.
        pos = sheet.evaluate("""(svg,[x,y])=>{
            const image=svg.querySelector('image'), box=svg.getBoundingClientRect()
            const p=new DOMPoint(image.width.baseVal.value*x,image.height.baseVal.value*y)
                .matrixTransform(svg.getScreenCTM())
            return {x:p.x-box.left,y:p.y-box.top}
        }""", [x, y])
        sheet.tap(position=pos)

    def change_page(action):
        old = raster.get_attribute('href')
        button(action).tap()
        expect(raster).to_have_attribute('href', re.compile('^(blob:|data:image/)'), timeout=15000)
        expect(raster).not_to_have_attribute('href', old, timeout=15000)

    try:
        page.goto(ORIGIN+'/?app=kerfmesh.duct&site=join')
        expect(button('PDF plan')).to_be_visible()
        assert not any(re.search(r'/pdf(?:[.-]|js)', r.url, re.I) for r in requests)
        page.goto(ORIGIN+'/?app=kerfmesh.duct&site=pdf')
        expect(button('Choose PDF')).to_be_visible()
        expect(panel.locator('input[type=file][accept*="pdf"]')).to_have_count(1)

        upload(b'Not a PDF document')
        expect(panel.get_by_role('alert').first).to_be_visible()
        expect(sheet).to_have_count(0)
        if width == 390:
            # Hold the first worker request until the user has cancelled.
            pending = []
            page.route('**/pdf.worker*.mjs', lambda route: pending.append(route), times=1)
            upload(local_pdf())
            expect(button('Cancel')).to_be_visible()
            for _ in range(100):
                if pending:
                    break
                page.wait_for_timeout(40)
            assert pending
            button('Cancel').tap()
            pending[0].abort()
            expect(sheet).to_have_count(0)
        upload(local_pdf())
        expect(sheet).to_be_visible(timeout=20000)
        assert raster.evaluate('e=>e.width.baseVal.value > e.height.baseVal.value')
        change_page('Rotate 90°')
        assert raster.evaluate('e=>e.width.baseVal.value < e.height.baseVal.value')
        fits()
        button('Close').tap()
        expect(floor).to_have_count(0)

        button('PDF plan').tap()
        button('Try sample plan').tap()
        expect(sheet).to_be_visible(timeout=15000)
        tap(.2, .2)
        expect(button('Undo point')).to_be_enabled()
        change_page('Next page')
        expect(panel).to_contain_text('Page 2 of 2')
        expect(button('Next page')).to_be_disabled()
        expect(button('Undo point')).to_be_disabled()
        change_page('Previous page')
        expect(panel).to_contain_text('Page 1 of 2')
        expect(button('Previous page')).to_be_disabled()
        button('Zoom in on plan').tap()
        expect(button('Fit page')).to_have_text('2×')
        button('Fit page').tap()
        fits()
        tap(.2, .2)
        tap(.5, .2)
        tap(.2, .2)
        tap(.2, .6)
        expect(panel).to_contain_text('Over 2% difference')
        expect(button('Apply floor plan')).to_be_disabled()
        button('Undo point').tap()
        tap(.2, .5)
        button('Use first point').tap()
        expect(button('Apply floor plan')).to_be_enabled()
        fits()
        if os.getenv('KM_SHOTS'):
            panel.screenshot(path=os.environ['KM_SHOTS']+'/duct-pdf-'+str(width)+'.png')
        button('Apply floor plan').tap()
        expect(floor).to_be_visible()
        assert floor.evaluate("""img=>{
            const clip=img.closest('svg[overflow="hidden"]')
            if(!clip || getComputedStyle(clip).pointerEvents!=='none')return false
            const width=img.width.baseVal.value, height=img.height.baseVal.value
            const near=(a,b)=>Math.abs(a-b)<.025
            // The sample room fills the central 60% of each page dimension.
            return near(clip.width.baseVal.value/width,.6) && near(clip.height.baseVal.value/height,.6)
                && near(-img.x.baseVal.value/width,.2) && near(-img.y.baseVal.value/height,.2)
        }""")
        if width == 390:
            with page.expect_download() as saved:
                page.get_by_role('button', name='Save', exact=True).tap()
            data = saved.value.path().read_bytes()
            for token in (b'blob:', b'data:image', b'private-room-test', b'%PDF-', b'base64'):
                assert token not in data
        button('Hide plan').tap()
        expect(floor).to_be_hidden()
        button('Show plan').tap()
        expect(floor).to_be_visible()
        button('PDF plan').tap()
        button('Remove plan').tap()
        expect(floor).to_have_count(0)
        expect(button('Show plan')).to_have_count(0)
        expect(button('Hide plan')).to_have_count(0)

        for req in requests:
            url = urlsplit(req.url)
            if url.scheme in ('http', 'https'):
                assert url.netloc == urlsplit(ORIGIN).netloc, req.url
                assert 'private-room-test' not in req.url
                body = req.post_data_buffer or b''
                assert b'private-room-test' not in body and b'%PDF-' not in body
        print('Local PDF, page switch, rotation, scale check, overlay and removal passed', width, flush=True)
    except Exception:
        print(panel.inner_text(timeout=2000)[-900:] if panel.count() else page.locator('body').inner_text()[-900:])
        raise
    finally:
        page.close()
        assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        try:
            for size in (390, 320, 1280):
                check(browser, size)
        finally:
            browser.close()
