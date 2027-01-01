"""Exercise the real touch pathway and interruption of room gestures."""
import json
import os
from playwright.sync_api import sync_playwright, expect
from workspace_panel import ORIGIN, serve


def check(browser, width, height):
    page=browser.new_page(viewport=dict(width=width,height=height), has_touch=True,is_mobile=True)
    page.set_default_timeout(15000)
    page.route('**/*',serve)
    for path in ('session', 'visit', 'save-check'):
        page.route(ORIGIN+'/api/'+path,lambda r:r.fulfill(json=dict(provider='Google',member=True,owner=False)))
    page.add_init_script('''navigator.mediaDevices.getUserMedia=async ()=>{
        throw new DOMException('Simulated denial','NotAllowedError')
    }''')
    cdp=page.context.new_cdp_session(page)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))

    def touch(kind,*points):
        cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,
            touchPoints=[dict(x=x,y=y,id=i+1) for i,(x,y) in enumerate(points)]))

    def center(el):
        box=el.bounding_box()
        return box['x']+box['width']/2,box['y']+box['height']/2

    def resize(w,h):
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate('() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')

    def button(label):
        return page.get_by_role('button', name=label, exact=True)

    def download(control):
        with page.expect_download() as saved:
            control.tap()
        return saved.value.path().read_bytes()

    try:
        page.goto(ORIGIN+'/?app=kerfmesh.interior')
        canvas=page.get_by_label('Interactive room')
        canvas.wait_for()
        zoom=page.locator('.timingToggle')
        undo=page.get_by_role('button',name='Undo design')
        turn=page.locator('.turnHandle')
        turn.wait_for()
        x,y=center(canvas)
        touch('Start',(x-35,y),(x+35,y))
        touch('Move',(x-49,y),(x+49,y))
        expect(zoom).not_to_have_text('100%')
        before=zoom.inner_text()
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        touch('Move',(x-70,y),(x+70,y))
        touch('End')
        expect(zoom).to_have_text(before)
        page.get_by_role('button',name='Fit',exact=True).tap()
        expect(zoom).to_have_text('100%')
        expect(undo).to_be_disabled()
        touch('Start',center(turn))
        resize(height,width)
        touch('End')
        resize(width,height)
        expect(undo).to_be_disabled()
        button('Scan room').tap()
        dialog=page.get_by_role('dialog',name='Scan room')
        expect(dialog.get_by_role('button',name='Retry camera')).to_be_visible(timeout=10000)
        dialog.get_by_role('button',name='Close',exact=True).tap()
        button('Expand tools').tap()
        button('New room').tap()
        button('Start empty room').tap()
        field=page.locator('[data-field="room.width"]')
        field.wait_for()
        field.tap()
        # Approximate the viewport shrink while a phone keyboard is visible.
        resize(width,height-240)
        field.fill('6.2')
        field.blur()
        button('Apply changes').tap()
        resize(width,height)
        expect(field).to_have_value('6.2')
        undo.tap()
        expect(field).not_to_have_value('6.2')
        button('Redo design').tap()
        expect(field).to_have_value('6.2')
        save=page.locator('.interior .paper')
        design=download(save)
        assert json.loads(design)['room']['width']==6.2
        button('Budget').tap()
        report=download(button('Export itemized CSV'))
        assert len(report.splitlines())>2
        with page.expect_file_chooser() as picker:
            button('Open').tap()
        picker.value.set_files(dict(name='room.kmi',mimeType='application/json',buffer=design))
        expect(undo).to_be_disabled()
        assert json.loads(download(save))==json.loads(design)
        button('Budget').tap()
        assert download(button('Export itemized CSV'))==report
        assert not errors,errors
        print('Pinch, blur, rotation, camera denial, edit, undo, save, reopen and CSV passed',width,flush=True)
    except Exception:
        print(page.locator('body').inner_text()[:850],errors,flush=True)
        raise
    finally:
        page.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader'])
        for size in [(320,640),(390,844)]:
            check(browser,*size)
        browser.close()
