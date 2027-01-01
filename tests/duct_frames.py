"""Exercise production orbit rendering, including the software fallback, without a server."""
import os
from playwright.sync_api import sync_playwright, expect
from workspace_panel import ORIGIN, serve


def check(pw, cpu):
    args = ['--disable-webgl'] if cpu else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=args)
    page = browser.new_page(viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    page.set_default_timeout(12000)
    page.route('**/*', serve)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""{
        const targets = new WeakSet()
        const count = window.orbitCounts = {gpu:0, cpu:0, uploads:0, releases:0}
        function watch(proto, method, key) {
            const fn=proto[method]
            proto[method]=function(...args) {
                if (this.canvas.closest('section[data-km-compact]')) targets.add(this.canvas)
                if (targets.has(this.canvas)) count[key]++
                return fn.apply(this,args)
            }
        }
        watch(WebGL2RenderingContext.prototype,'drawArrays','gpu')
        watch(WebGL2RenderingContext.prototype,'bufferData','uploads')
        watch(WebGL2RenderingContext.prototype,'deleteBuffer','releases')
        watch(CanvasRenderingContext2D.prototype,'putImageData','cpu')
    }""")
    try:
        page.goto(ORIGIN + '/?app=kerfmesh.duct&site=' + os.getenv('KM_FRAME_SITE', 'join'))
        button = lambda label: page.get_by_role('button', name=label, exact=True)
        button('3D').tap()
        button('View controls').tap()
        canvas = page.locator('section[data-km-compact] canvas')
        expect(canvas).to_be_visible()
        result = button('Zoom in').evaluate("""async button=>{
            const tick=()=>new Promise(requestAnimationFrame)
            const snapshot=()=>({...window.orbitCounts})
            await tick();await tick();await tick()
            const before=snapshot()
            for(let i=0;i<4;i++){
                button.click()
                await Promise.resolve()
            }
            await tick();await tick()
            const after=snapshot()
            await tick();await tick()
            return {before,after,idle:snapshot()}
        }""")
        key = 'cpu' if cpu else 'gpu'
        before, after = result['before'], result['after']
        print(key, result, flush=True)
        assert before[key] > 0 and after[key]-before[key] == 1, result
        assert after == result['idle'] and after['uploads'] == before['uploads']
        expect(button('View controls')).to_have_text('244%')
        button('Reset view').tap()
        expect(button('View controls')).to_have_text('100%')
        button('Plan').tap()
        expect(canvas).to_have_count(0)
        if not cpu:
            assert page.evaluate('orbitCounts.releases') == 1
            # Remount the same drawing after warm-up. A detached canvas must
            # release its buffer, including when an edit queued another draw.
            for i in range(10):
                button('3D').tap()
                page.wait_for_function('n => orbitCounts.uploads === n', arg=i+2)
                button('Plan').tap()
                expect(canvas).to_have_count(0)
                assert page.evaluate('orbitCounts.releases') == i+2
            print('10 WebGL view reopen/release cycles passed', flush=True)
        assert not errors, errors
    finally:
        browser.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for cpu in (False, True):
            check(pw, cpu)
