"""Profile mobile preview redraws with local production assets and a synthetic camera."""
import os
from playwright.sync_api import sync_playwright
from workspace_panel import ORIGIN, serve


def check(browser, cpu):
    page = browser.new_page(viewport=dict(width=390, height=844), device_scale_factor=2,
                            is_mobile=True, has_touch=True)
    page.set_default_timeout(12000)
    page.route('**/*', serve)
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""{
        const counts=window.counts={gpu:0,cpu:0,images:0}
        function watch(proto,method,key) {
            const original=proto[method]
            proto[method]=function(...args){
                if(this.canvas.closest('.manual')) counts[key]++
                return original.apply(this,args)
            }
        }
        watch(WebGL2RenderingContext.prototype,'drawArrays','gpu')
        watch(CanvasRenderingContext2D.prototype,'putImageData','cpu')
        watch(CanvasRenderingContext2D.prototype,'createImageData','images')
    }""")
    try:
        page.goto(ORIGIN + '/?app=kerfmesh.duct&site=join')
        button = lambda name: page.get_by_role('button', name=name, exact=True)
        button('Place in camera').tap()
        button('Pin this view').wait_for()
        target = page.locator('.manual .target')
        result = target.evaluate("""async el=>{
            const tick=()=>new Promise(requestAnimationFrame)
            const snapshot=()=>({...counts})
            const turn=async ()=>{
                el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))
                await Promise.resolve()
            }
            await tick();await tick();await tick()
            const before=snapshot()
            for(let i=0;i<4;i++) await turn()
            await tick();await tick()
            const after=snapshot()
            const timings=[]
            for(let i=0;i<20;i++){
                const t=performance.now()
                await turn()
                await tick()
                timings.push(performance.now()-t)
            }
            await tick();await tick()
            const moved=snapshot()
            await tick();await tick()
            return {before,after,moved,idle:snapshot(),median:timings.sort((a,b)=>a-b)[10]}
        }""")
        key='cpu' if cpu else 'gpu'
        print(key, result, flush=True)
        before,after,moved = (result[k] for k in ('before','after','moved'))
        assert before[key]>0 and after[key]-before[key]==1
        assert moved[key]-after[key]==20 and result['idle']==moved
        if cpu:
            assert moved['images']==before['images']
        button('Move').tap()
        target.press('ArrowRight')
        button('Zoom in').tap()
        page.wait_for_function("document.querySelector('.manual canvas').style.transform.includes('scale(1.2)')")
        page.wait_for_timeout(100)
        assert page.evaluate('counts')==moved
        page.set_viewport_size(dict(width=844,height=390))
        page.wait_for_function("p=>counts[p.key]>p.previous",arg=dict(key=key,previous=moved[key]))
        if cpu:
            assert page.evaluate('counts.images')==moved['images']+1
        button('Plan').tap()
        assert not errors, errors
    finally:
        page.close()


def background(browser):
    # The headless shell keeps tabs visible. Simulate the document transition
    # while exercising the real camera controller with Chromium fake media.
    for app in ('duct&site=join', 'interior'):
        page = browser.new_page(viewport=dict(width=390,height=844), is_mobile=True, has_touch=True)
        page.route('**/*', serve)
        page.set_default_timeout(12000)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.add_init_script("""{
            const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
            navigator.mediaDevices.getUserMedia = async options=>{
                const stream = await get(options)
                window.lastTrack = stream.getVideoTracks()[0]
                return stream
            }
        }""")

        def button(name):
            return page.get_by_role('button', name=name, exact=True)

        def hide_and_resume():
            page.evaluate("""() => {
                Object.defineProperty(document,'hidden',{value:true,configurable:true})
                document.dispatchEvent(new Event('visibilitychange'))
            }""")
            page.wait_for_timeout(350)
            page.evaluate("""() => {
                delete document.hidden
                document.dispatchEvent(new Event('visibilitychange'))
            }""")

        try:
            page.goto(ORIGIN + '/?app=kerfmesh.' + app)
            if app == 'interior':
                button('Zoom in').tap()
                before = page.locator('.timingToggle').inner_text()
                hide_and_resume()
                assert page.locator('.timingToggle').inner_text() == before
                button('Scan room').tap()
            else:
                button('Place in camera').tap()
            button('Pin this view').wait_for()
            assert page.evaluate("lastTrack.readyState==='live'")
            hide_and_resume()
            button('Start camera').wait_for()
            assert page.evaluate("lastTrack.readyState==='ended'")
            button('Start camera').tap()
            button('Pin this view').wait_for()
            button('Stop camera').tap()
            assert page.evaluate("lastTrack.readyState==='ended'")
            assert not errors, errors
            print('Camera paused, restarted and stopped', app, flush=True)
        finally:
            page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for cpu in (True,False):
            flags=['--disable-webgl'] if cpu else ['--enable-unsafe-swiftshader']
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),
                args=[*flags,'--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
            try:
                check(browser,cpu)
                if not cpu:
                    background(browser)
            finally:
                browser.close()
