"""Hosted bundle integration test. Route pinned OCCT files locally. No network."""
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

client = Path(os.getenv("KM_CLIENT", "hosted")).resolve()
assets = Path(os.environ["KM_OCCT"]).resolve()
sample = os.getenv("KM_STEP")
shots = os.getenv("KM_SHOTS")


def serve(route):
    url = urlparse(route.request.url)
    if url.hostname in ("raw.githubusercontent.com", "unpkg.com"):
        file = Path(url.path).name
        assert file in ("replicad_single.js", "replicad_single.wasm")
        return route.fulfill(path=assets / file, headers={"Access-Control-Allow-Origin": "*"})
    if url.hostname != "localhost":
        return route.abort()
    if url.path.startswith("/api/"):
        return route.fulfill(json={"signedIn": False, "member": False, "owner": False})
    file = (client / (url.path[1:] or "index.html")).resolve()
    if file.is_relative_to(client) and file.is_file():
        return route.fulfill(path=file)
    return route.abort()


def shot(name):
    if shots:
        page.screenshot(path=Path(shots) / (name + ".png"), timeout=30000)


def loaded():
    page.wait_for_selector(".ml-play, .motion-lab [role=alert]", timeout=230000)
    print(page.locator(".motion-lab").inner_text()[:650], flush=True)
    assert page.locator(".ml-play").is_visible()


with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"), args=["--disable-webgl" if os.getenv("KM_CPU") else "--enable-unsafe-swiftshader"])
    page = b.new_page(viewport={"width": 390, "height": 800})
    errors = []
    workers = []
    page.on("worker", lambda worker: workers.append(worker.url))
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", serve)
    try:
        if os.getenv("KM_VIEWER"):
            from viewer_linkage import check
            check(page, shot)
            assert not errors, errors
            raise SystemExit(0)
        page.goto("http://localhost:5439/?app=kerfmesh.motion")
        page.get_by_text("Try four-bar").wait_for()
        shot("entry")
        page.get_by_text("Try four-bar").click()
        loaded()
        expect(page.get_by_text("3 / 4", exact=True)).to_be_visible()
        if os.getenv("KM_CPU"):
            expect(page.get_by_text("CPU preview")).to_be_visible()
        for field in ("friction","drag"):
            box=page.locator(f"input[id$='-{field}']")
            expect(box).to_have_value("0")
            box.fill("0.001")
            box.press("Tab")
            expect(box).to_have_value("0.001")
            box.fill("0")
            box.press("Tab")
        shot("sample")
        page.get_by_role("button", name="Coast").click()
        page.locator("input[id$='-fy']").fill("10")
        page.locator("input[id$='-fy']").press("Tab")
        page.locator("input[id$='-ox']").fill("200")
        page.locator("input[id$='-ox']").press("Tab")
        expect(page.locator(".ml-panel")).to_contain_text("Applied torque 2 N·m")
        page.get_by_role("button", name="Coast").click()
        page.locator("input[id$='-drive']").fill("0.00002")
        page.locator("input[id$='-drive']").press("Tab")
        page.get_by_role("button", name="Run", exact=True).click()
        page.wait_for_function("document.querySelector('.ml-play b').innerText !== '0.0°'")
        page.get_by_role("button", name="Pause", exact=True).click()
        page.get_by_role("button", name="Reset position").click()
        assert page.locator(".ml-play b").inner_text() == "0.0°"
        page.locator(".ml-panel").evaluate("(element)=>element.scrollTop=0")
        for w,h in [(320,670),(800,390),(1280,820)]:
            page.set_viewport_size({"width":w, "height":h})
            shot(str(w))
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if os.getenv("KM_ROTOR"):
            from viewer_linkage import wait_travel
            page.goto("http://localhost:5439/?app=kerfmesh.motion&sample=rotor")
            loaded()
            expect(page.get_by_text("52 / 64", exact=True)).to_be_visible()
            expect(page.get_by_text("3.00° tilt")).to_be_visible()
            friction=page.locator("input[id$='-friction']")
            friction.fill("1")
            friction.press("Tab")
            page.get_by_role("button",name="Run",exact=True).click()
            expect(page.get_by_text("Shaft stalled.", exact=False)).to_be_visible()
            expect(page.locator(".ml-key")).to_contain_text("Held by bearing friction")
            assert page.locator(".ml-play b").inner_text() == "0.0°"
            friction.fill("0")
            friction.press("Tab")
            page.get_by_role("slider", name="Drive position").fill("90")
            for angle in ("+1.3°","+6.1°","-1.3°","-6.1°"):
                expect(page.get_by_text(angle, exact=True)).to_be_visible()
            shot("rotor")
            if os.getenv("KM_LOADS"):
                page.get_by_text("Hydraulics & forces", exact=True).click()
                cap=page.get_by_label("Pressure limit")
                cap.fill("0.00001")
                cap.press("Tab")
                page.get_by_role("button", name="Try +3").click()
                expect(page.get_by_text("Pressure cutoff on", exact=False)).to_be_visible(timeout=45000)
                expect(page.get_by_text("Active 0 / 0 / 0 mm")).to_be_visible()
                cap.fill("100")
                cap.press("Tab")
                page.get_by_text("Hydraulics & forces", exact=True).click()
                page.get_by_text("Blade aerodynamics · Off").click()
                page.get_by_label("Blade model").select_option("Axial flow")
                expect(page.get_by_text("Axial thrust")).to_be_visible()
            page.get_by_role("button", name="Try +3").click()
            wait_travel(page)
            expect(page.get_by_text("3.99° tilt")).to_be_visible()
            for angle in ("-1.7°","+4.7°","+1.8°","-4.7°"):
                expect(page.get_by_text(angle, exact=True)).to_be_visible()
            page.get_by_role("button",name="Run", exact=True).click()
            page.wait_for_function("document.querySelector('.ml-play b').innerText !== '90.0°'")
            page.get_by_role("button",name="Zero", exact=True).click()
            wait_travel(page)
            expect(page.get_by_text("3.00° tilt")).to_be_visible()
            page.get_by_role("button",name="Pause", exact=True).click()
            page.set_viewport_size({"width":360,"height":780})
            shot("rotor-mobile")
            if os.getenv("KM_LOADS"):
                page.get_by_role("button",name="Reset position").click()
                page.get_by_text("Dynamic contact · Off").click()
                assert not any("impact.worker" in url for url in workers)
                page.get_by_role("button",name="Arm contact").click()
                expect(page.get_by_role("button",name="Clear contact")).to_be_visible(timeout=35000)
                page.get_by_role("button",name="Run",exact=True).click()
                expect(page.get_by_text("Contact stopped the drive.",exact=False)).to_be_visible(timeout=45000)
                expect(page.get_by_role("button",name="Run",exact=True)).to_be_visible()
                assert sum("impact.worker" in url for url in workers) == 1
                expect(page.get_by_text("Last impulse")).to_contain_text("N·s")
                shot("impact")
                page.get_by_role("button",name="Clear contact").click()
                expect(page.get_by_text("Dynamic contact · Off")).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if sample:
            page.locator(".motion-lab input[type=file]").set_input_files(sample)
            loaded()
            if os.getenv("KM_CHECK_SWASH"):
                expect(page.get_by_text("67 / 93", exact=True)).to_be_visible()
                page.get_by_role("slider", name="Drive position").fill("90")
                for angle in ("+3.6°","-2.8°","+17.7°","-18.6°"):
                    expect(page.get_by_text(angle, exact=True)).to_be_visible()
                from viewer_linkage import strokes, wait_travel
                strokes(page,[3,-2,2])
                wait_travel(page)
                expect(page.get_by_text("9.19° tilt")).to_be_visible(timeout=30000)
                for angle in ("+4.7°","-3.5°","+19.4°","-20.1°"):
                    expect(page.get_by_text(angle, exact=True)).to_be_visible()
            shot("assembly")
            page.get_by_text("Follow driver").click()
            page.get_by_text("Moving only").click()
            page.get_by_role("button", name="Run", exact=True).click()
            page.wait_for_function("document.querySelector('.ml-play b').innerText !== '90.0°'")
            page.get_by_role("button", name="Pause", exact=True).click()
            page.set_viewport_size({"width":360,"height":780})
            shot("follow")
        assert not errors, errors
        print("Passed Motion Lab")
    except Exception:
        print(errors, page.locator("body").inner_text()[:500])
        shot("failure")
        raise
    finally:
        b.close()
