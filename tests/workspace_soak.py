"""Single-tab lifecycle rehearsal on a local production build.

CHROMIUM=/path/to/chromium KM_OCCT=/dir/with/pinned/files python tests/workspace_soak.py
Use --seconds 0 for a short release check. All camera inputs are synthetic.
Use --warmup 5 to reproduce the early baseline. Chromium 141 heap snapshots
showed continued code compilation through cycle ten. Keep every cold sample,
and decide the warm-up count before starting the timed window.
This measures main-page JS heap, not GPU residency or whole-process RSS.
"""
import argparse
import json
import os
from pathlib import Path
from time import monotonic
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from workspace_panel import BUILD, ORIGIN, serve


# A fresh STEP worker requests the pinned 22 MiB engine on every load.
# Avoid replaying large base64 responses through the automation driver.
# Cache only the fixture bytes in this isolated context. Each rotor still
# uses the shipped parser, integrity checks, compilation and worker teardown.
FIXTURES = ('replicad_single.js', 'replicad_single.wasm', 'kestrel.step')
WORKER_FETCH = """
const networkFetch = self.fetch.bind(self)
self.fetch = async (url, options) => {
    const key = new URL(url,self.location).pathname.split('/').pop()
    if (key !== 'replicad_single.js' && key !== 'replicad_single.wasm') return networkFetch(url, options)
    options?.signal?.throwIfAborted()
    return (await caches.open('soak')).match('/fixtures/'+key)
}
"""


def route_local(route):
    url = urlparse(route.request.url)
    if url.netloc != urlparse(ORIGIN).netloc:
        return route.abort()
    if url.path.startswith('/fixtures/'):
        name = Path(url.path).name
        assert name in FIXTURES
        root = BUILD / 'step' if name == 'kestrel.step' else Path(os.environ['KM_OCCT'])
        return route.fulfill(path=root / name)
    if url.path == '/step/worker.js':
        return route.fulfill(content_type='text/javascript',
                             body=WORKER_FETCH + (BUILD / 'step/worker.js').read_text())
    return serve(route)


def cache_fixtures(page):
    page.evaluate("""async names=>{
        const cache=await caches.open('soak')
        await cache.addAll(names.map(key=>'/fixtures/'+key))
        const get=window.fetch.bind(window)
        window.fetch=async (url, options)=>{
            if (String(url)!==location.origin+'/step/kestrel.step') return get(url,options)
            options?.signal?.throwIfAborted()
            return cache.match('/fixtures/kestrel.step')
        }
    }""", list(FIXTURES))


# Hold only active tracks. Never keep detached canvases alive for measurement.
WATCH = """{
    const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    const tracks=new Set(), canvases=new Set(), seen=new WeakSet()
    let started=0
    navigator.mediaDevices.getUserMedia=async options=>{
        const stream=await get(options)
        for (const track of stream.getTracks()) { tracks.add(track); started++ }
        return stream
    }
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(...args){
        if (this.isConnected && !seen.has(this)) {
            canvases.add(new WeakRef(this))
            seen.add(this)
        }
        return original.apply(this,args)
    }
    window.resources=()=>{
        for (const t of tracks) if (t.readyState==='ended') tracks.delete(t)
        for (const ref of canvases) if (!ref.deref()) canvases.delete(ref)
        return {tracks:tracks.size, started, attached:document.querySelectorAll('canvas').length,
            detached:[...canvases].filter(c=>!c.deref().isConnected).length}
    }
}"""


def run(browser, seconds, cycles, warmup_count):
    page = browser.new_page(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    page.route('**/*', route_local)
    page.add_init_script(WATCH)
    page.set_default_timeout(15000)
    page.on('dialog', lambda dialog: dialog.accept())
    errors = []
    spawned = 0

    def record_worker(worker):
        nonlocal spawned
        spawned += 1

    page.on('worker', record_worker)
    page.on('pageerror', lambda error: errors.append(str(error)))
    cdp = page.context.new_cdp_session(page)
    hub = page.get_by_role('dialog', name='KerfMesh workspace')

    def tap(label):
        page.get_by_role('button', name=label, exact=True).tap()

    def close():
        tap('Apps and add-ins')
        hub.get_by_text('Open workspaces', exact=True).click()
        hub.get_by_role('button', name='Close', exact=True).click()
        hub.get_by_text('Open workspaces', exact=True).wait_for(state='detached')
        hub.wait_for()

    def cycle():
        tap('Open Duct Planner')
        tap('3D')
        tap('View controls')
        tap('Zoom in')
        tap('Place in camera')
        page.wait_for_function('resources().tracks>0')
        close()
        tap('Open Interior Designer')
        # Automation drag handles can keep the target alive in DevTools.
        # Use the browser input domain without exporting a DOM reference.
        page.wait_for_function("""() => !!document.querySelector('canvas[aria-label="Interactive room"]')""")
        x,y = page.evaluate("""() => {
            const rect=document.querySelector('canvas[aria-label="Interactive room"]').getBoundingClientRect()
            return [rect.left+rect.width/2,rect.top+rect.height/2]
        }""")
        for event,span in [('touchStart',30), ('touchMove',50), ('touchEnd',0)]:
            points = [dict(x=x+span*i,y=y,id=i+1) for i in (-1,1)] if span else []
            cdp.send('Input.dispatchTouchEvent', dict(type=event, touchPoints=points))
        page.wait_for_timeout(500)
        close()
        tap('Open Motion Lab')
        tap('Try rotor')
        page.wait_for_function("""() => document.querySelector('.ml-panel')?.innerText.includes('52 / 64') && !!document.querySelector('.ml-play')""", timeout=120000)
        tap('Run')
        page.wait_for_function("document.querySelector('.ml-play b').innerText !== '0.0°'")
        close()
        assert not errors, errors

    def sample(i):
        page.wait_for_timeout(900)
        for _ in range(2):
            cdp.send('HeapProfiler.collectGarbage')
            page.wait_for_timeout(200)
        stats = page.evaluate('resources()')
        memory = cdp.send('Runtime.getHeapUsage')
        stats.update(workers=len(page.workers), spawned=spawned, heap=memory['usedSize'],
                     backing=memory.get('backingStorageSize'), embedder=memory.get('embedderHeapUsedSize'),
                     **cdp.send('Memory.getDOMCounters'))
        print(json.dumps(dict(cycle=i, elapsed=round(monotonic()-start, 1), **stats)), flush=True)
        return stats

    try:
        print(browser.version, flush=True)
        page.goto(ORIGIN + '/?app=kerfmesh.duct&site=join')
        cache_fixtures(page)
        close()
        start = monotonic()
        warmup = []
        for i in range(1-warmup_count, 1):
            cycle()
            warmup.append(sample(i))
        baseline = warmup[-1]
        start = monotonic()
        samples = []
        while len(samples) < cycles or monotonic()-start < seconds:
            cycle()
            samples.append(sample(len(samples)+1))
        cold = 100*(samples[-1]['heap']/warmup[0]['heap']-1)
        print(f'From first cold cycle {cold:+.2f}%, warm-up cycles {warmup_count}', flush=True)
        growth = 100*(samples[-1]['heap']/baseline['heap']-1)
        print(f'{len(samples)} cycles, {monotonic()-start:.1f}s, retained JS heap {growth:+.2f}%', flush=True)
        for i, stats in enumerate([*warmup, *samples], 1):
            assert stats['workers'] == stats['tracks'] == stats['detached'] == 0, stats
            assert stats['attached'] == baseline['attached'], stats
            assert stats['started'] >= i and stats['spawned'] >= i, stats
        assert not errors, errors
        assert growth <= 10
    except Exception:
        print(page.locator('body').inner_text()[-1500:], errors, spawned, flush=True)
        raise
    finally:
        page.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--seconds', type=int, default=1800)
    parser.add_argument('--cycles', type=int, default=10)
    parser.add_argument('--warmup', type=int, default=10)
    args = parser.parse_args()
    if args.seconds < 0 or args.cycles < 1 or args.warmup < 1:
        parser.error('Specify a nonnegative duration and at least one warm-up and measured cycle')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),
            args=['--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
        try:
            run(browser, args.seconds, args.cycles, args.warmup)
        finally:
            browser.close()
