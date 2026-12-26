"""Offline packaged Viewer test. Reuse the isolated routes from motion_lab.py."""
from pathlib import Path
import os
from playwright.sync_api import expect

def strokes(page, values):
    for letter,value in zip("ABC", values):
        box = page.get_by_label("Stroke "+letter+" ·")
        box.fill(str(value))
        box.press("Tab")
    page.get_by_role("button",name="Set strokes",exact=True).click()


def wait_travel(page):
    travel=page.get_by_role("progressbar",name="Stroke travel")
    expect(travel).to_be_visible(timeout=30000)
    expect(travel).to_have_count(0,timeout=30000)


def hydraulics(page,shot):
    page.get_by_text("Hydraulics & forces",exact=True).click()
    flow=page.get_by_label("Flow per leg")
    expect(flow).to_have_value("1")
    expect(page.get_by_label("Piston area")).to_have_value("200")
    flow.fill("0.75")
    flow.press("Tab")
    expect(page.get_by_text("Δp · bar",exact=True)).to_be_visible()
    shot("hydraulics")
    page.get_by_text("Hydraulics & forces",exact=True).click()


def check_layout(page,shot):
    group=page.get_by_role("group",name="Swashplate actuators")
    for width in (1280,390):
        page.set_viewport_size({"width":width,"height":820})
        group.scroll_into_view_if_needed()
        assert group.evaluate("""box=>{
          const r=box.getBoundingClientRect()
          const fields=Array.from(box.querySelectorAll('input[aria-label^="Stroke "]'),e=>e.getBoundingClientRect())
          return r.width>=230 && fields.length===3 && fields.every(f=>f.left>=r.left-1 && f.right<=r.right+1 &&
             f.top===fields[0].top && f.top>=r.top && f.bottom<=r.bottom)
        }""")
        shot("actuators-"+str(width))
    page.set_viewport_size({"width":1280,"height":820})


def check(page, shot):
    workers = []
    page.on('worker', lambda w: workers.append(w.url))
    rotor = os.getenv('KM_CHECK_SWASH')
    path = os.environ["KM_STEP"] if rotor else str(Path('public/step/four-bar.step').resolve())
    count, driver, axis = (93, 3, 'Y') if rotor else (4, 1, 'Z')
    moving = 67 if rotor else 3
    page.set_viewport_size({'width':1280, 'height':820})
    page.goto('http://localhost:5439/?app=kerfmesh.viewer')
    page.locator('input[type=file]').first.set_input_files(path)
    button = lambda name: page.get_by_role('button', name=name, exact=True)
    button('Open STEP').click()
    expect(page.locator('body')).to_contain_text(f'{count} / {count} parts',timeout=175000)
    assert not any('solve.worker' in url for url in workers)
    page.keyboard.press('Shift+j')
    panel = page.get_by_role('region', name='Joint motion')
    status = panel.locator('.status')
    expected = f'{moving} moving · {count-moving} held'
    expect(status).to_contain_text(expected,timeout=110000)
    print(panel.inner_text()[-350:])
    scope = page.get_by_label('Motion scope', exact=True)
    drivers = page.get_by_label('Driver part', exact=True)
    angle = page.get_by_label('Angle in degrees', exact=True)
    direction = page.get_by_label('Joint axis', exact=True)
    expect(scope).to_have_value('auto')
    expect(direction).to_have_value(axis)
    assert drivers.locator('option:checked').inner_text().startswith(str(driver)+' ·')
    angle.fill('92')
    expect(status).to_contain_text(expected)
    if rotor:
        expect(panel.locator('.drive-report .angles b')).to_have_text(['3.3°','-2.5°','18.1°','-19.0°'])
        strokes(page,[3,-2,2])
        wait_travel(page)
        expect(status).to_contain_text('9.19°',timeout=30000)
        expect(angle).to_have_value('92')
        check_layout(page,shot)
        hydraulics(page,shot)
        if os.getenv('KM_LOADS'):
            page.get_by_text("Hydraulics & forces",exact=True).click()
            cap=page.get_by_label("Pressure limit")
            cap.fill("0.00001")
            cap.press("Tab")
            button('Zero').click()
            expect(page.get_by_text("Pressure cutoff on",exact=False)).to_be_visible(timeout=45000)
            expect(status).to_contain_text('9.19°')
            cap.fill("100")
            cap.press("Tab")
            page.get_by_text("Hydraulics & forces",exact=True).click()
        strokes(page,[-5,-5,-5])
        expect(panel.get_by_role('alert')).to_contain_text('Previous pose retained',timeout=30000)
        expect(status).to_contain_text('9.19°')
        button('Zero').click()
        wait_travel(page)
        expect(status).to_contain_text('8.16°',timeout=30000)
    assert scope.locator('option').count() == 3
    shot('axial')
    button('Play motion').click()
    expect(button('Pause motion')).to_be_visible()
    expect(button('Coast')).to_be_enabled()
    expect(panel.locator('.drive-report strong')).not_to_have_text('0.0 rpm')
    if rotor:
        strokes(page,[1,0,0])
        wait_travel(page)
        expect(status).to_contain_text('8.27°',timeout=30000)
        expect(button('Pause motion')).to_be_visible()
        button('Zero').click()
        wait_travel(page)
        expect(status).to_contain_text('8.16°',timeout=30000)
    if os.getenv('KM_PROFILE'):
        metrics = page.evaluate('''async () => {
          const slider=document.querySelector('[aria-label="Joint position"]')
          let old=slider.value,count=0,frames=0
          const begin=performance.now()
          while (performance.now()-begin < 3500) {
            await new Promise(requestAnimationFrame)
            frames++
            if(slider.value!==old){count++;old=slider.value}
          }
          return {seconds:(performance.now()-begin)/1000,count,frames}
        }''')
        print('Animation frame callbacks and visible angle updates',metrics)
        assert metrics['count'] >= 2
    button('Coast').click()
    expect(panel.locator('.drive-report')).to_contain_text('Drive 0 N·m')
    button('Reverse').click()
    expect(panel.locator('.drive-report')).to_contain_text('Drive -')
    button('Pause motion').click()
    angle.fill('92')
    for other in set('XYZ')-{axis}:
        direction.select_option(other)
        expect(status).to_contain_text(f'{count} visible parts move together')
        shot('tilt-'+other)
    direction.select_option(axis)
    expect(status).to_contain_text(expected)
    scope.select_option('assembly')
    expect(status).to_contain_text(f'{count} visible parts move together')
    scope.select_option('')
    expect(status).to_have_count(0)
    expect(button('Clearance')).to_be_visible()
    scope.select_option('auto')
    expect(status).to_contain_text(expected,timeout=45000)
    button('Apply motion').click()
    expect(panel).to_have_count(0)
    page.keyboard.press('Shift+j')
    expect(status).to_contain_text(expected,timeout=45000)
    expect(angle).to_have_value('92')
    page.set_viewport_size({'width':390,'height':820})
    button('Reset').click()
    expect(angle).to_have_value('0')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    shot('phone')
    assert sum('solve.worker' in url for url in workers) == 1, workers
    if rotor:
        strokes(page,[3,-2,2])
        wait_travel(page)
        expect(status).to_contain_text('9.19°',timeout=30000)
        button('Apply motion').click()
        page.keyboard.press('Shift+j')
        expect(status).to_contain_text('9.19°',timeout=30000)
        expect(page.get_by_label('Stroke B ·')).to_have_value('-2')
    button('Cancel motion').click()
    assert sum('solve.worker' in url for url in workers) == (2 if rotor else 1), workers
    print('Passed Viewer linked motion', count)
