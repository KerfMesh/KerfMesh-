"""Exercise the standalone build in Chromium with and without WebGL."""
import argparse
import base64
import struct
import zipfile
from concurrent.futures import ProcessPoolExecutor, as_completed
import json
import os
import re
from pathlib import Path
from time import monotonic
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check_layout(browser, width, height):
    phone = width <= 760 and height > 480
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=phone)
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((ROOT / "dist" / "index.html").as_uri())

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def docked():
        panel, view = (page.locator(selector).bounding_box() for selector in ("aside", "article"))
        return panel["y"] < view["y"] if phone else panel["x"] > view["x"]

    toolbar = page.get_by_role("navigation", name="Viewport tools")
    grip = page.get_by_role("separator", name="Resize Structure")
    modal = page.get_by_role("dialog", name="Workspace layout")
    expect(grip).to_have_attribute("aria-orientation", "horizontal" if phone else "vertical")
    original = int(grip.get_attribute("aria-valuenow"))
    button("Measure").click()
    page.get_by_label("Snap to").select_option("part")
    button("Spur gear · 32T").click()
    page.keyboard.press("Shift+l")
    expect(modal).to_be_visible()
    button("Top" if phone else "Right").click()
    modal.get_by_role("checkbox", name="Measure").click()
    button("Move Fit up").click()
    modal.get_by_role("checkbox", name="Visibility & history").click()
    button("Apply").click()
    assert docked()
    expect(page.locator(".inspect")).to_contain_text("Pick second part")
    expect(button("Measure")).to_have_count(0)
    expect(toolbar.get_by_role("button").nth(1)).to_have_attribute("aria-label", "Fit")
    expect(toolbar.get_by_role("button", name="Visibility & history")).to_be_visible()
    page.keyboard.press("Shift+m")
    expect(page.locator(".inspect")).to_have_count(0)
    grip.press("ArrowDown" if phone else "ArrowLeft")
    expect(grip).to_have_attribute("aria-valuenow", str(original + 12))
    rect = grip.bounding_box()
    x, y = rect["x"] + rect["width"]/2, rect["y"] + rect["height"]/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x if phone else x-24, y+24 if phone else y, steps=4)
    page.mouse.up()
    expect(grip).to_have_attribute("aria-valuenow", str(original + 36))
    expect(page.locator("main:has(canvas) > footer")).to_contain_text("R0")
    button("Toggle parts").click()
    expect(grip).to_have_count(0)
    button("Toggle parts").click()
    page.reload()
    expect(grip).to_have_attribute("aria-valuenow", str(original + 36))
    assert docked()
    expect(button("Measure")).to_have_count(0)
    assert page.locator("body").evaluate("el => el.scrollWidth <= window.innerWidth")
    if width == 390:
        page.set_viewport_size({"width": height, "height": width})
        expect(grip).to_have_attribute("aria-orientation", "vertical")
        expect(grip).to_have_attribute("aria-valuenow", "244")
        assert page.locator("aside").bounding_box()["x"] == 0
        page.set_viewport_size({"width": width, "height": height})
        expect(grip).to_have_attribute("aria-valuenow", str(original + 36))
        assert docked()
    button("Commands").click()
    page.get_by_role("combobox", name="Find a command").fill("customize")
    page.keyboard.press("Enter")
    button("Reset defaults").click()
    page.keyboard.press("Escape")
    assert docked()
    expect(button("Measure")).to_have_count(0)
    button("Workspace layout").click()
    button("Reset defaults").click()
    button("Apply").click()
    expect(grip).to_have_attribute("aria-valuenow", str(original))
    assert not docked()
    expect(button("Measure")).to_be_visible()
    button("Hide Spur gear · 32T").click()
    expect(page.locator("main:has(canvas) > footer")).to_contain_text("5 / 6 parts")
    button("Show Spur gear · 32T").click()
    expect(page.locator("main:has(canvas) > footer")).to_contain_text("6 / 6 parts")
    button("Undo").click()
    expect(button("Show Spur gear · 32T")).to_be_visible()
    button("Redo").click()
    expect(button("Hide Spur gear · 32T")).to_be_visible()
    button("Toggle parts").click()
    assert page.locator("aside").evaluate("el => el.scrollWidth <= el.clientWidth")
    button("Toggle parts").click()
    assert not errors, errors
    page.close()
    print(f"Passed layout {width}x{height}")


def check_commands(page, width):
    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    palette = page.get_by_role("dialog", name="3D Viewer commands")
    query = page.get_by_role("combobox", name="Find a command")
    search = page.get_by_role("searchbox")
    search.focus()
    page.keyboard.press("Shift+m")
    expect(button("Measure")).to_have_attribute("aria-pressed", "false")
    search.fill("")
    button("Commands").click()
    expect(query).to_be_focused()
    query.fill("isolate")
    expect(palette.get_by_role("option")).to_be_disabled()
    query.fill("not-an-action")
    expect(palette).to_contain_text("No matching commands")
    query.fill("inspect")
    # Review commands can precede Measure. Exercise real keyboard navigation
    # and check its destination before executing the selected command.
    options = palette.locator('[role="option"]:enabled')
    section = options.filter(has_text="Section")
    expect(section).to_have_count(1)
    for _ in range(options.count()):
        page.keyboard.press("ArrowDown")
        if section.get_attribute("aria-selected") == "true":
            break
    expect(section).to_have_attribute("aria-selected", "true")
    page.keyboard.press("Enter")
    expect(button("Section")).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Control+k")
    expect(query).to_be_focused()
    page.keyboard.press("Escape")
    expect(palette).to_be_hidden()
    expect(button("Section")).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Shift+s")
    expect(button("Section")).to_have_attribute("aria-pressed", "false")
    page.keyboard.press("Shift+m")
    expect(button("Measure")).to_have_attribute("aria-pressed", "true")
    if width < 900:
        button("Commands").tap()
    else:
        button("Commands").click()
    query.fill("ruler")
    palette.get_by_role("option").click()
    expect(button("Measure")).to_have_attribute("aria-pressed", "false")
    expect(palette).to_be_hidden()
    button("Spur gear · 32T").click()
    page.keyboard.press("Shift+i")
    expect(page.locator("main:has(canvas) > footer")).to_contain_text("1 / 6 parts")
    page.keyboard.press("Control+z")
    expect(page.locator("main:has(canvas) > footer")).to_contain_text("6 / 6 parts")
    button("Spur gear · 32T").click()


def check_visibility(page):
    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    footer = page.locator("main:has(canvas) > footer")
    panel = page.get_by_role("dialog", name="Visibility & history")
    button("Visibility & history").click()
    expect(panel).to_be_visible()
    assert panel.evaluate("el => el.scrollWidth <= el.clientWidth")
    panel.get_by_label("Filter visibility").fill("Hub")
    button("Hide matches").click()
    expect(panel).to_contain_text("4 / 6 visible")
    expect(footer).to_contain_text("6 / 6 parts")
    button("History").click()
    expect(panel).to_contain_text("apply or reset")
    button("Parts").click()
    button("Apply (2)").click()
    expect(footer).to_contain_text("4 / 6 parts")
    button("Undo").click()
    expect(footer).to_contain_text("6 / 6 parts")
    button("Redo").click()
    expect(footer).to_contain_text("4 / 6 parts")
    page.keyboard.press("Shift+v")
    button("History").click()
    panel.get_by_role("button", name="All parts visible").click()
    expect(footer).to_contain_text("6 / 6 parts")
    expect(button("Redo")).to_be_enabled()
    button("Visibility & history").click()
    panel.get_by_role("checkbox", name="Show Drive sleeve").uncheck()
    button("Reset").click()
    expect(button("Apply")).to_be_disabled()
    panel.get_by_role("button", name="Hide all").click()
    expect(panel).to_contain_text("0 / 6 visible")
    page.keyboard.press("Escape")
    expect(panel).to_be_hidden()
    expect(footer).to_contain_text("6 / 6 parts")
    expect(button("Redo")).to_be_enabled()


def check_drawing_commands(page):
    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    button("Commands").click()
    palette = page.get_by_role("dialog", name="2D Drawing commands")
    expect(palette).to_be_visible()
    expect(palette).not_to_contain_text("Section")
    page.get_by_role("combobox", name="Find a command").fill("swap")
    page.keyboard.press("Enter")
    expect(page.locator(".reading2d")).to_contain_text("ΔY 60.00")
    page.keyboard.press("Shift+p")
    expect(button("Hole A")).to_have_count(0)
    button("Show inspector").click()
    expect(page.locator(".reading2d")).to_contain_text("134.16 mm")
    page.keyboard.press("Shift+m")
    button("Commands").click()
    page.keyboard.press("Escape")
    expect(page.locator(".reading2d")).to_contain_text("134.16 mm")


def check(browser, backend, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=width < 900)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if "Shader Error" in msg.text else None)
    if backend == "CPU" and width == 1280:
        # Chromium requires a secure origin for the private file system.
        page.route("https://kerfmesh.test/", lambda route: route.fulfill(
            path=ROOT / "dist" / "index.html", content_type="text/html"))
        page.goto("https://kerfmesh.test/")
    else:
        page.goto((ROOT / "dist" / "index.html").as_uri())
    page.set_default_timeout(10000)

    def button(label):
        return page.get_by_role("button", name=label, exact=True)

    footer = page.locator("main:has(canvas) > footer")
    expect(footer).to_contain_text("Local · " + backend)
    expect(footer).to_contain_text("65,312 triangles")
    assert page.locator("body").evaluate("el => el.scrollWidth <= window.innerWidth")
    display = page.get_by_role("combobox",name="Display mode")
    expect(display).to_have_value("shaded")
    if width in (1280,390):
        display.select_option("edges")
        expect(display).to_have_attribute("aria-busy","false")
        expect(display).to_have_value("edges")
        button("Section").click()
        fill = page.get_by_role("combobox",name="Section fill")
        expect(fill).to_have_value("hatch")
        expect(page.get_by_text("5 capped",exact=True)).to_be_visible(timeout=10000)
        fill.select_option("cross")
        expect(fill).to_have_value("cross")
        button("Flip").click()
        expect(page.get_by_text("5 capped",exact=True)).to_be_visible(timeout=10000)
        button("Flip").click()
        for mode in ("hlv", "hlr"):
            display.select_option(mode)
            expect(display).to_have_attribute("aria-busy","false")
            expect(display).to_have_value(mode)
            expect(button("Section")).to_have_attribute("aria-pressed","true")
        display.select_option("wireframe")
        expect(display).to_have_value("wireframe")
        expect(page.get_by_text("Wireframe hides fill")).to_be_visible()
        fill.select_option("hatch")
        expect(button("Section")).to_have_attribute("aria-pressed","true")
        button("Section").click()
        page.keyboard.press("Shift+d")
        expect(display).to_have_value("shaded")
        expect(footer).to_contain_text("R0")
    if width == 1280:
        button("Toggle grid").click()
        expect(button("Toggle grid")).to_have_attribute("aria-pressed", "false")
        expect(page.locator("article.grid")).to_have_count(0)
        button("Toggle grid").click()
        button("Zoom in").click()
        button("Zoom out").click()
        button("Isometric view").click()
    if backend == "CPU" and width in (1280, 390):
        # Read the canvas directly so the SVG marker alone cannot pass this test.
        def pixels():
            return page.locator("canvas").evaluate("""async canvas => {
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
                return canvas.toDataURL()
            }""")
        shaded = pixels()
        display.select_option("edges")
        expect(display).to_have_attribute("aria-busy","false")
        outlined = pixels()
        display.select_option("wireframe")
        wire = pixels()
        assert len({wire,outlined,shaded}) == 3
        display.select_option("shaded")
        assert pixels() == shaded
        button("Joint motion").click()
        button("Slide").click()
        rest = pixels()
        page.get_by_label("Travel in mm").fill("40")
        assert pixels() != rest
        button("Reset").click()
        assert pixels() == rest
        page.get_by_label("Travel in mm").fill("40")
        button("Cancel motion").click()
        assert pixels() == rest
    check_commands(page, width)
    check_visibility(page)
    search = page.get_by_role("searchbox")
    button("Transmission").click()
    expect(button("Spur gear · 32T")).to_have_count(0)
    search.fill("gear")
    expect(page.locator(".tree button[aria-pressed]")).to_have_count(1)
    button("Spur gear · 32T").click()
    button("Isolate").click()
    expect(footer).to_contain_text("1 / 6 parts")
    button("Undo").click()
    expect(footer).to_contain_text("6 / 6 parts")
    button("Redo").click()
    button("Show all").click()
    search.fill("")
    expect(button("Transmission")).to_have_attribute("aria-expanded", "false")
    button("Transmission").click()
    button("Toggle parts").click()
    expect(search).to_have_count(0)
    button("Toggle parts").click()
    if height > 500:
        button("View top").click()
        expect(button("View front")).to_have_count(0)
        button("Fit").click()
        expect(button("View top")).to_be_visible()
    page.get_by_label("Camera view").select_option("iso")
    files = page.locator('input[type=file]')
    revision = button("Visibility & history").inner_text()
    if backend == "CPU" and width in (390, 1280):
        button("File formats and import report").click()
        guide = page.get_by_role("dialog",name="File formats & import report")
        guide.get_by_role("searchbox").fill("drive.SLDASM")
        expect(guide).to_contain_text("Convert externally")
        expect(guide).to_contain_text("licensed translator")
        button("Close file guide").click()
        files.set_input_files({"name":"drive.SLDASM","mimeType":"application/octet-stream","buffer":b"fixture"})
        expect(page.get_by_role("alert")).to_contain_text("SOLIDWORKS")
        button("Details").click()
        expect(guide).to_contain_text("drive.SLDASM")
        expect(guide).to_contain_text("Drive assembly")
        button("Close file guide").click()
        button("Dismiss error").click()
        assert button("Visibility & history").inner_text() == revision
    files.set_input_files({"name": "bad.glb", "mimeType": "model/gltf-binary", "buffer": b"broken"})
    expect(page.get_by_role("alert")).to_contain_text("bad.glb")
    expect(footer).to_contain_text("6 / 6 parts")
    assert button("Visibility & history").inner_text() == revision
    expect(button("Undo")).to_be_enabled()
    button("Dismiss error").click()
    if backend == "CPU" and width in (390, 1280):
        obj = b"o Clamp\ng Rail\nv 0 0 0\nv 100 0 0\nv 100 60 0\nv 0 60 0\nf 1 2 3 4\ng Lip\nv 0 0 5\nf -1 1 2\n"
        model = {"name":"fixture.OBJ","mimeType":"model/obj","buffer":obj}
        files.set_input_files(model)
        units = page.get_by_role("dialog", name="Choose OBJ units")
        expect(units).to_contain_text("fixture.OBJ")
        units.get_by_role("button", name="Cancel").click()
        expect(footer).to_contain_text("6 / 6 parts")
        files.set_input_files(model)
        button("mm").click()
        expect(footer).to_contain_text("2 / 2 parts")
        expect(button("Clamp")).to_be_visible()
        expect(page.locator(".details .row")).to_contain_text("100.00")
        button("Hide Lip").click()
        expect(footer).to_contain_text("1 / 2 parts")
        files.set_input_files({**model,"buffer":obj + b"f 0 1 2"})
        button("mm").click()
        expect(page.get_by_role("alert")).to_contain_text("OBJ line 11")
        expect(footer).to_contain_text("1 / 2 parts")
        button("Dismiss error").click()
        button("Save project as").click()
        expect(page.get_by_label("File name", exact=True)).to_have_value("fixture")
        with page.expect_download() as saved:
            button("Download").click()
        assert saved.value.suggested_filename == "fixture.km"
        files.set_input_files({"name":"fixture.km","mimeType":"application/octet-stream",
                               "buffer":Path(saved.value.path()).read_bytes()})
        button("Open project").click()
        expect(page.get_by_role("heading", name="fixture.km")).to_be_visible()
        expect(footer).to_contain_text("1 / 2 parts")
        expect(button("Show Lip")).to_be_visible()
        expect(page.locator(".details .row")).to_contain_text("100.00")
        # Pick a JSON root by itself, then fill in the missing buffers.
        positions = {"name":"body.bin","mimeType":"application/octet-stream",
                     "buffer":struct.pack("<9f",0,0,0,.1,0,0,0,.05,0)}
        indices = {"name":"indices.bin","mimeType":"application/octet-stream","buffer":bytes([0,1,2])}
        manifest = {
            "asset":{"version":"2.0"},"scene":0,"scenes":[{"nodes":[0,1]}],
            "nodes":[{"name":"Upper","mesh":0},{"name":"Lower","mesh":0,"translation":[0,0,.05]}],
            "meshes":[{"primitives":[{"attributes":{"POSITION":0},"indices":1}]}],
            "buffers":[{"uri":"body.bin","byteLength":36},{"uri":"indices.bin","byteLength":3}],
            "bufferViews":[{"buffer":0,"byteLength":36},{"buffer":1,"byteLength":3}],
            "accessors":[{"bufferView":0,"type":"VEC3","componentType":5126,"count":3,
                          "min":[0,0,0],"max":[.1,.05,0]},
                         {"bufferView":1,"type":"SCALAR","componentType":5121,"count":3}]}
        root = {"name":"plates.gltf","mimeType":"model/gltf+json","buffer":json.dumps(manifest).encode()}
        files.set_input_files(root)
        missing = page.get_by_role("dialog",name="Add companion files")
        expect(missing).to_contain_text("body.bin")
        expect(missing).to_contain_text("indices.bin")
        missing.get_by_role("button",name="Cancel").click()
        expect(button("Show Lip")).to_be_visible()
        files.set_input_files([indices,root])
        expect(missing).to_contain_text("body.bin")
        expect(missing).not_to_contain_text("indices.bin")
        missing.locator('input[type=file]').set_input_files(positions)
        expect(button("Hide Lower")).to_be_visible()
        button("Hide Lower").click()
        button("Save project as").click()
        expect(page.get_by_role("dialog",name="Save project as")).to_contain_text("2 companion files")
        with page.expect_download() as saved:
            button("Download").click()
        assert saved.value.suggested_filename == "plates.km"
        with zipfile.ZipFile(saved.value.path()) as archive:
            assert archive.testzip() is None
            assert archive.read("source.gltf") == root["buffer"]
            assert archive.read("asset-0.bin") == indices["buffer"]
            assert archive.read("asset-1.bin") == positions["buffer"]
        files.set_input_files([positions,root,indices])
        expect(footer).to_contain_text("2 / 2 parts")
        files.set_input_files({"name":"plates.km","mimeType":"application/octet-stream",
                               "buffer":Path(saved.value.path()).read_bytes()})
        button("Open project").click()
        expect(page.get_by_role("heading",name="plates.km")).to_be_visible()
        expect(button("Show Lower")).to_be_visible()
        expect(footer).to_contain_text("1 / 2 parts")
        # Retry OBJ twice and preserve the explicitly chosen centimetres.
        panel = {**model, "buffer":b"mtllib panel.mtl\nusemtl Hatch\nvt 0 0\nvt 1 0\nvt 1 1\n"
                 b"v 0 0 0\nv 10 0 0\nv 10 6 0\nf 1/1 2/2 3/3"}
        library = {"name":"panel.mtl", "mimeType":"text/plain",
                   "buffer":b"newmtl Hatch\nKd 1 1 1\nmap_Kd stripe.png"}
        texture = {"name":"stripe.png","mimeType":"image/png","buffer":base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAk0lEQVR4nLXVOwoAIRRDURc0heWs2f3ZzwiCKOr7JZD63DKplmzak1/TElWvJRsCDt0Q8OnagFtXBSK6HAjqQiCu3wIQ/RhA6fsAUN8EsPoagOtTgKGPAEnvAZ7eAlTdHLDq7XCouiHg07UBt64KRHQ5ENSFQFy/BSD6MYDS9wGgvglg9TUA16cAQx8Bkt4DPP0PfJBdxj3QFvo6AAAAAElFTkSuQmCC")}
        files.set_input_files(panel)
        button("cm").click()
        expect(missing).to_contain_text("panel.mtl")
        missing.get_by_role("button",name="Cancel").click()
        expect(button("Show Lower")).to_be_visible()
        files.set_input_files(panel)
        button("cm").click()
        expect(missing).to_contain_text("panel.mtl")
        missing.locator('input[type=file]').set_input_files(library)
        expect(missing).to_contain_text("stripe.png")
        missing.locator('input[type=file]').set_input_files(texture)
        expect(button("Source colors")).to_be_visible()
        expect(page.locator(".details .row")).to_contain_text("100.00")
        button("fixture.OBJ").click()
        page.locator(".finish-info summary").click()
        expect(page.locator(".finish-values")).to_contain_text("32 × 32 px")
        files.set_input_files([texture,panel,library])
        expect(units).to_contain_text("2 companion files selected")
        button("mm").click()
        expect(page.locator(".details .row")).to_contain_text("10.00")
        files.set_input_files(panel)
        button("mm").click()
        missing.get_by_role("button", name="Geometry only").click()
        expect(button("Source colors")).to_have_count(0)
    stl = b"""solid test
facet normal 0 0 1
outer loop
vertex 0 0 0
vertex 100 0 0
vertex 0 60 0
endloop
endfacet
endsolid test
"""
    files.set_input_files({"name": "fixture.stl", "mimeType": "model/stl", "buffer": stl})
    button("mm").click()
    expect(footer).to_contain_text("1 / 1 parts")
    expect(button("Visibility & history")).to_contain_text("R0")
    expect(button("Undo")).to_be_disabled()
    expect(page.locator(".details .row")).to_contain_text("100.00")
    # Front view of a 100 x 60 mm right triangle with a 124 mm fitted span.
    page.get_by_label("Camera view").select_option("front")
    button("Measure").click()
    page.get_by_label("Snap to").select_option("vertex")
    canvas = page.locator("canvas")
    box = canvas.bounding_box()
    scale = min(box["width"], box["height"]) / 124
    def project(x, y):
        return {"x": box["width"] / 2 + (x - 50) * scale,
                "y": box["height"] / 2 + (30 - y) * scale}

    def pick(x, y):
        position = project(x, y)
        if width < 900:
            canvas.tap(position=position)
        else:
            canvas.click(position=position)

    status = page.locator(".reading")
    pick(10, 12)
    expect(status).to_contain_text("Pick second point")
    pick(70, 10)
    expect(status).to_contain_text("100.00 mm")
    expect(status).to_contain_text("Mesh estimate")
    page.get_by_label("Camera view").select_option("iso")
    expect(status).to_contain_text("100.00 mm")
    page.get_by_label("Camera view").select_option("front")
    button("Section").click()
    expect(status).to_contain_text("Pick first point")
    expect(page.locator(".cut span")).to_contain_text("50.00 mm")
    # The open STL adds a report row asynchronously. Use the right corner
    # beside the tray on desktop and the top corner above it on touch screens.
    probe = (88, 4)
    if width < 900:
        page.get_by_label("Section axis").select_option("y")
        expect(page.locator(".cut span")).to_contain_text("30.00 mm")
        probe = (8, 48)
    expect(page.locator(".caprow [role=status]")).to_contain_text("1 open")
    expect(page.locator(".inspect summary")).to_contain_text("Section issues")
    if backend == "CPU" and width == 1280:
        button("Saved dimensions").click()
        book = page.get_by_role("dialog", name="Saved dimensions")
        expect(book).to_be_visible()
        button("Close dimensions").click()
        expect(book).to_be_hidden()

    def section_pick():
        # A rejected pick must reach the canvas too. Report any obstruction.
        blocker = canvas.evaluate("""(canvas, {x, y}) => {
            const rect = canvas.getBoundingClientRect()
            const hit = document.elementFromPoint(rect.left + x, rect.top + y)
            return hit === canvas ? null : hit?.getAttribute('aria-label') || hit?.tagName || 'outside viewport'
        }""", project(*probe))
        assert blocker is None, f"Section pick {probe} blocked by {blocker} at {width}x{height}"
        pick(*probe)

    section_pick()
    expect(status).to_contain_text("Pick first point")
    expect(page.locator(".dimension circle")).to_have_count(0)
    button("Flip").click()
    expect(button("Flip")).to_have_attribute("aria-pressed", "true")
    section_pick()
    expect(status).to_contain_text("Pick second point")
    expect(page.locator(".dimension circle")).to_have_count(1)
    button("Section").click()
    expect(page.locator(".dimension circle")).to_have_count(0)
    page.get_by_label("Snap to").select_option("surface")
    pick(10, 12)
    pick(40, 12)
    expect(page.locator(".dimension circle")).to_have_count(2)
    # The two markers render before the worker returns the distance.
    expect(status.locator("b")).to_have_text(re.compile(r"^\d+(?:\.\d+)? mm$"))
    distance = float(status.locator("b").inner_text().split()[0])
    assert abs(distance - 30) < 1, distance
    button("Clear").click()
    expect(page.locator(".dimension circle")).to_have_count(0)
    kinds = page.get_by_label("Snap to")
    kinds.select_option("edge")
    pick(35, 5)
    expect(page.locator(".dimension path")).to_have_count(2)
    assert float(page.locator(".dimension path").first.get_attribute("stroke-width")) <= 1.5
    pick(5, 25)
    expect(status).to_contain_text("90.00°")
    expect(status).to_contain_text("0.00 mm")
    button("Perpendicular from B to A").click()
    expect(status).to_contain_text("Edge line")
    expect(status).to_contain_text("Mesh estimate")
    assert abs(float(status.locator("b").inner_text().split()[0]) - 25) < 1.1
    triangle = page.locator(".dimension .triangle")
    expect(triangle.locator("polygon")).to_have_count(1)
    expect(triangle.locator("polyline")).to_have_count(2)
    legs = page.locator(".legs > div")
    def values():
        return [float(el.inner_text().split()[-1]) for el in legs.all()]
    normal, offset, diagonal = values()
    assert abs(offset - 35) < 1.1
    assert abs((normal**2 + offset**2)**0.5 - diagonal) < 0.02
    if width >= 900:
        expect(page.locator(".dimension text")).to_have_count(3)
    page.get_by_label("Camera view").select_option("iso")
    assert values() == [normal, offset, diagonal]
    page.get_by_label("Camera view").select_option("front")
    button("Perpendicular from A to B").click()
    assert values() == [offset, normal, diagonal]
    assert abs(float(status.locator("b").inner_text().split()[0]) - 35) < 1.1
    button("Common perpendicular to both lines").click()
    expect(status).to_contain_text("0.00 mm")
    button("Minimum distance").click()
    expect(status).to_contain_text("Minimum distance")
    expect(triangle).to_have_count(0)
    expect(legs).to_have_count(0)
    kinds.select_option("midpoint")
    pick(35, 5)
    expect(status).to_contain_text("Length 100.00 mm")
    kinds.select_option("vertex")
    pick(10, 12)
    expect(status).to_contain_text("50.00 mm")
    page.locator(".inspect summary").click()
    page.get_by_label("Display units").select_option("in")
    expect(status).to_contain_text("1.97 in")
    expect(status).to_contain_text("Mesh estimate")
    with page.expect_download() as download:
        button("Save JSON").click()
    record = json.loads(download.value.path().read_text())
    assert record["provenance"] == {"source": "mesh", "accuracy": "approximate", "toleranceMetres": None}
    assert abs(record["distanceMM"] - 50) < 1e-4
    page.get_by_label("Display units").select_option("mm")
    page.locator(".inspect summary").click()
    kinds.select_option("face")
    pick(32, 18)
    expect(status).to_contain_text("Pick second face")
    kinds.select_option("surface")
    pick(28, 24)
    expect(status).to_contain_text("0.00 mm")
    expect(page.locator(".targets")).to_contain_text("face")
    expect(page.locator(".targets")).to_contain_text("surface")
    files.set_input_files(str(ROOT / "examples" / "Drive.glb"))
    expect(page.get_by_role("heading", name="Drive.glb")).to_be_visible()
    expect(footer).to_contain_text("65,312 triangles")
    expect(button("Hub")).to_have_attribute("aria-expanded", "true")
    if backend == "CPU" and width == 390:
        button("Joint motion").click()
        angle = page.get_by_label("Angle in degrees", exact=True)
        angle.fill("90")
        page.get_by_label("Joint axis").select_option("Y")
        page.get_by_label("Follower part").select_option(index=1)
        linked = page.get_by_label("Follower angle", exact=True)
        expect(linked).to_have_text("-45°")
        button("Apply motion").click()
        # A download-only host still supports portable projects.
        page.evaluate("window.showSaveFilePicker = undefined")
        button("Save project as").click()
        dialog = page.get_by_role("dialog", name="Save project as")
        expect(dialog.get_by_label("File name")).to_have_value("Drive")
        dialog.get_by_label("File name").fill("Drive.KM")
        expect(button("Choose location")).to_have_count(0)
        with page.expect_download() as saved:
            button("Download").click()
        assert saved.value.suggested_filename == "Drive.km"
        assert files.get_attribute("accept") is None
        for name in ["Drive.km", "Drive.kerfmesh", "Drive.km.zip"]:
            button("Sample").click()
            files.set_input_files({"name":name, "mimeType":"application/octet-stream",
                                   "buffer":saved.value.path().read_bytes()})
            button("Open project").click()
            expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()
            expect(footer).to_contain_text("65,312 triangles")
        page.keyboard.press("Shift+j")
        expect(angle).to_have_value("90")
        expect(page.get_by_label("Joint axis")).to_have_value("Y")
        expect(linked).to_have_text("-45°")
        button("Slide").click()
        page.get_by_label("Travel in mm").fill("25")
        button("Cancel motion").click()
        button("Joint motion").click()
        expect(linked).to_have_text("-45°")
        button("Remove saved motion").click()
    expect(button("Measure")).to_have_attribute("aria-pressed", "false")
    button("Sample").click()
    expect(page.get_by_role("heading", name="Drive assembly")).to_be_visible()
    button("Measure").click()
    kinds.select_option("part")
    button("Spur gear · 32T").click()
    button("Drive sleeve").click()
    expect(status).to_contain_text("8.29 mm", timeout=20000)
    button("Perpendicular from B to A").click()
    expect(triangle).to_have_count(1)
    expect(page.locator(".legs")).to_contain_text("Plane offset")
    normal, offset, diagonal = values()
    assert abs((normal**2 + offset**2)**0.5 - diagonal) < 0.02
    button("Clear").click()
    button("Spur gear · 32T").click()
    button("Drive sleeve").click()
    button("Measure").click()
    expect(status).to_have_count(0)
    # Each app owns a retained surface. Hidden shortcuts must not change the other app.
    files.set_input_files({"name": "retained.stl", "mimeType": "model/stl", "buffer": stl})
    button("mm").click()
    expect(page.get_by_role("heading", name="retained.stl")).to_be_visible()
    if backend == "CPU" and width == 1280:
        # Substitute only the system picker. Write into Chromium's private file system.
        page.evaluate("""() => {
          window.showSaveFilePicker = async options => {
            if (!window.cancelled) {
              window.cancelled = true
              throw new DOMException('Cancelled', 'AbortError')
            }
            const dir = await navigator.storage.getDirectory()
            window.savedHandle = await dir.getFileHandle(options.suggestedName, { create: true })
            return window.savedHandle
          }
        }""")
        button("Save project as").click()
        button("Choose location").click()
        expect(page.get_by_role("dialog", name="Save project as")).to_be_visible()
        expect(page.get_by_role("alert")).to_have_count(0)
        button("Choose location").click()
        expect(page.get_by_role("dialog", name="Save project as")).to_be_hidden()
        assert page.evaluate("savedHandle.name") == "retained.km"
        payload = page.evaluate("async () => Array.from(new Uint8Array(await (await savedHandle.getFile()).arrayBuffer()))")
        files.set_input_files({"name":"retained.km", "mimeType":"application/octet-stream","buffer":bytes(payload)})
        button("Open project").click()
        expect(page.get_by_role("heading", name="retained.km")).to_be_visible()
        # Subsequent vertex picks verify that millimetres survived the round trip.
        page.evaluate("async () => (await navigator.storage.getDirectory()).removeEntry(savedHandle.name)")
    page.get_by_label("Camera view").select_option("front")
    button("Measure").click()
    kinds.select_option("vertex")
    box = canvas.bounding_box()
    scale = min(box["width"], box["height"]) / 124
    pick(10, 12)
    pick(70, 10)
    expect(status).to_contain_text("100.00 mm")
    assert page.locator("main").count() == 1
    button("2D Drawing").click()
    expect(button("2D Drawing")).to_be_focused()
    expect(canvas).to_be_hidden()
    assert page.locator("body").evaluate("el => el.scrollWidth <= window.innerWidth")
    reading = page.locator(".reading2d")
    expect(reading).to_contain_text("160.00 × 100.00")
    for label in ("Centre A", "Centre C"):
        if width < 900:
            button(label).tap()
        else:
            button(label).click()
    expect(reading).to_contain_text("134.16 mm")
    expect(reading).to_contain_text("ΔY -60.00")
    check_drawing_commands(page)
    page.get_by_label("Drawing units").select_option("in")
    expect(reading).to_contain_text("5.282 in")
    page.keyboard.press("Escape")
    expect(reading).to_contain_text("PLATE SIZE")
    button("Hole A").click()
    button("Hole B").click()
    button("Dimensions").click()
    expect(button("Dimensions")).to_have_attribute("aria-pressed", "false")
    button("Switch theme").click()
    expect(page.locator(".drawing")).to_have_class("drawing dark")
    button("Zoom in").click()
    expect(page.locator(".drawing footer")).to_contain_text("125%")
    button("3D Viewer").click()
    expect(button("3D Viewer")).to_be_focused()
    expect(button("Switch theme")).to_have_attribute("aria-pressed", "true")
    button("Switch theme").click()
    expected = "retained.km" if backend == "CPU" and width == 1280 else "retained.stl"
    expect(page.get_by_role("heading", name=expected)).to_be_visible()
    if height > 500:
        expect(button("View front")).to_be_visible()
    expect(status).to_contain_text("100.00 mm")
    button("2D Drawing").click()
    expect(reading).to_contain_text("4.724 in")
    expect(page.locator(".drawing footer")).to_contain_text("125%")
    button("Fit drawing").click()
    expect(page.locator(".drawing footer")).to_contain_text("100%")
    assert page.locator("main").count() == 2
    assert page.locator("canvas").count() == 1
    if width in (390, 1280):
        button("3D Viewer").click()
        button("Sample").click()
        expect(footer).to_contain_text("6 / 6 parts")
        button("Commands").click()
        page.get_by_role("option", name=re.compile("Try roller conveyor")).click()
        button("Use sample files").click()
        expect(footer).to_contain_text("19 / 19 parts")
        colors = button("Source colors")
        expect(colors).to_have_attribute("aria-pressed","true")
        def colored_pixels():
            return canvas.evaluate("""async canvas => {
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
                const rgb = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
                let blue = 0, amber = 0
                for (let i=0; i<rgb.length; i+=4) {
                    if (rgb[i+2] > rgb[i]+20) blue++
                    if (rgb[i] > rgb[i+2]+45) amber++
                }
                return [blue,amber]
            }""")
        if backend == "CPU":
            assert min(colored_pixels()) > 10
        colors.click()
        expect(colors).to_have_attribute("aria-pressed","false")
        if backend == "CPU":
            assert colored_pixels() == [0,0]
        colors.click()
        button("Roller 5").click()
        expect(page.locator(".appearance")).to_contain_text("Banded steel")
        button("Front rail").click()
        expect(page.locator(".appearance")).to_contain_text("Ocean blue")
        expect(page.locator(".details .row")).to_contain_text("480.00")
        button("Sample").click()
        expect(colors).to_have_count(0)
        button("Commands").click()
        page.get_by_role("option", name=re.compile("Try guarded conveyor")).click()
        expect(footer).to_contain_text("26 / 26 parts")
        button("Guard window").click()
        page.locator(".finish-info summary").click()
        for value in ("Metallic 0%", "Roughness 15%", "Opacity 22%"):
            expect(page.locator(".finish-values")).to_contain_text(value)
        colors.click()
        expect(colors).to_have_attribute("aria-pressed","false")
        expect(footer).to_contain_text("26 / 26 parts")
    assert not errors, errors
    page.close()
    print(f"Passed {backend} {width}x{height}")
    if backend == "WebGL" and width == 1280:
        check_instance_draws(browser)


def check_instance_draws(browser):
    """Assert submitted draw calls separately from the SDK batch count."""
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(15000)
    page.goto((ROOT / "dist" / "index.html").as_uri() + "?demo=assembly")
    footer = page.locator("main:has(canvas) > footer")
    expect(footer).to_contain_text("Local · WebGL")
    expect(footer).to_contain_text("500 / 500 parts")

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def report(copies, calls):
        # The report snapshots the last completed on-demand frame.
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))")
        button("File formats and import report").click()
        button("Import report").click()
        stats = page.locator("dialog[open] .performance")
        for label, value in [("Repeated parts", 500), ("Instanced parts", copies),
                             ("Instance batches", int(copies > 0)), ("WebGL draw calls", calls)]:
            if value is not None:
                expect(stats.locator(f'dt:text-is("{label}") + dd')).to_have_text(str(value))
        button("Close file guide").click()

    report(500, 1)
    button("Spacer 1").click()
    report(499, 2)
    button("Isolate").click()
    expect(footer).to_contain_text("1 / 500 parts")
    report(0, 1)
    button("Undo").click()
    expect(footer).to_contain_text("500 / 500 parts")
    button("Section").click()
    report(0, None)
    button("Section").click()
    expect(button("Spacer 1")).to_have_attribute("aria-pressed", "true")
    report(499, 2)
    assert not errors, errors
    page.close()


def check_gear_train(browser, width, height):
    page = browser.new_page(viewport={"width":width, "height":height}, has_touch=width < 760)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    page.goto((ROOT / "dist" / "index.html").as_uri() + "?demo=gears")

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    angle = page.get_by_label("Angle in degrees", exact=True)
    display = page.get_by_label("Shaft angles")
    middle = page.get_by_label("Follower angle", exact=True)
    last = page.get_by_label("Follower 2 angle", exact=True)
    expect(display).to_be_visible()
    expect(display).to_contain_text("75°")
    expect(angle).to_have_value("90")
    expect(middle).to_have_text("-45°")
    expect(last).to_have_text("75°")
    expect(page.locator(".joint-guides g")).to_have_count(3, timeout=20000)
    assert display.evaluate("el => el.scrollWidth <= el.clientWidth")
    results = page.get_by_role("group", name="Clearance results")
    marker = page.locator(".clearance-marker")
    detection = page.get_by_role("switch", name="Collision detection")
    monitor = page.get_by_role("status", name="Collision result")
    expect(detection).not_to_be_checked()
    detection.press("Space")
    expect(detection).to_be_checked()
    expect(monitor).to_contain_text("Gap 0.319 mm", timeout=32000)
    page.get_by_label("Follower 2 output").fill("25")
    expect(monitor).to_contain_text("Surfaces cross", timeout=32000)
    expect(marker).to_have_count(1)
    detection.click()
    expect(detection).not_to_be_checked()
    expect(monitor).to_have_count(0)
    expect(marker).to_have_count(0, timeout=15000)
    expect(angle).to_have_value("90")
    page.get_by_label("Follower 2 output").fill("24")
    detection.click()
    button("Play motion").click()
    expect(monitor).to_contain_text(re.compile("Sampling|Sample "), timeout=10000)
    detection.click()
    expect(monitor).to_have_count(0)
    if button("Pause motion").is_visible():
        button("Pause motion").click()
    angle.fill("90")
    button("Clearance").click()
    expect(detection).to_be_checked()
    expect(results).to_contain_text("Gap 0.319 mm", timeout=20000)
    expect(results).to_contain_text("Gap 0.325 mm")
    expect(marker).to_have_count(1)
    results.get_by_role("button").nth(1).click()
    expect(results.get_by_role("button").nth(1)).to_have_attribute("aria-pressed", "true")
    button("Pick pair").click()
    page.get_by_label("Second clearance part").select_option(index=2)
    expect(results).to_contain_text("76.324 mm", timeout=20000)
    button("Back to motion").click()
    expect(marker).to_have_count(0)
    page.get_by_label("Follower 2 output").fill("25")
    button("Clearance").click()
    expect(results).to_contain_text("Surfaces cross", timeout=20000)
    expect(results.get_by_role("button").first).to_contain_text("Output-24T")
    expect(results.get_by_role("button").first).to_have_attribute("aria-pressed", "true")
    button("Motion range").click()
    scans = page.get_by_role("group", name="Range results")
    scrub = page.get_by_label("Inspect sample")
    samples = page.get_by_label("Samples", exact=True)
    expect(page.get_by_label("Range end")).to_have_value("90")
    samples.fill("1")
    expect(button("Scan range")).to_be_disabled()
    samples.fill("61")
    button("Scan range").click()
    button("Cancel scan").click()
    expect(scans).to_have_count(0)
    button("Scan range").click()
    detection.click()
    expect(detection).not_to_be_checked()
    expect(angle).to_have_value("90")
    expect(marker).to_have_count(0)
    button("Clearance").click()
    button("Motion range").click()
    samples.fill("7")
    button("Scan range").click()
    expect(scans).to_contain_text("First sampled crossing at 30°", timeout=32000)
    expect(scans).to_contain_text("First contact at 26.205")
    expect(scans).to_contain_text("No mesh contact along rotation")
    button("Inspect first contact").click()
    expect(page.get_by_text("First mesh contact", exact=True)).to_be_visible()
    expect(marker).to_have_count(1)
    button("Return to sample 3").press("Enter")
    expect(scans.get_by_role("button").first).to_contain_text("Output-24T")
    expect(scans).to_contain_text("Min gap 0.291 mm")
    expect(scrub).to_have_attribute("aria-valuetext", "30° · Surfaces cross")
    expect(marker).to_have_count(1)
    assert page.locator(".scan").evaluate("el => el.scrollWidth <= el.clientWidth")
    def image():
        return page.locator("canvas").evaluate("""async canvas => {
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
            return canvas.toDataURL()
        }""")
    if width == 390:
        crossing = image()
    scrub.press("ArrowLeft")
    expect(scrub).to_have_attribute("aria-valuetext", "15° · Gap 0.130 mm")
    if width == 390:
        assert image() != crossing
    scans.get_by_role("button").last.click()
    expect(scrub).to_have_attribute("aria-valuetext", re.compile("Gap 0.291 mm"))
    button("Pick pair").click()
    expect(scans).to_have_count(0)
    expect(marker).to_have_count(0, timeout=15000)
    button("Back to motion").click()
    expect(angle).to_have_value("90")
    button("Slide").click()
    page.get_by_label("Travel in mm").fill("20")
    button("Clearance").click()
    button("Motion range").click()
    page.get_by_label("Range end").fill("-20")
    samples.fill("3")
    button("Scan range").click()
    expect(scans).to_contain_text("Min gap", timeout=32000)
    expect(scans).to_contain_text("No mesh contact along slide")
    scrub.press("End")
    expect(scrub).to_have_attribute("aria-valuetext", re.compile("^-20 mm"))
    button("Back to motion").click()
    page.get_by_label("Joint axis").select_option("X")
    button("Clearance").click()
    button("Motion range").click()
    samples.fill("2")
    button("Scan range").click()
    expect(scans).to_contain_text("First contact at", timeout=32000)
    sampled = scrub.get_attribute("aria-valuetext")
    button("Inspect first contact").press("Enter")
    expect(page.get_by_text("First mesh contact", exact=True)).to_be_visible()
    expect(marker).to_have_count(1)
    assert page.locator(".scan").evaluate("el => el.scrollWidth <= el.clientWidth")
    button("Return to sample 2").click()
    expect(scrub).to_have_attribute("aria-valuetext", sampled)
    button("Inspect first contact").click()
    samples.fill("3")
    expect(scans).to_have_count(0)
    expect(marker).to_have_count(0, timeout=15000)
    button("Back to motion").click()
    expect(page.get_by_label("Travel in mm")).to_have_value("20")
    page.get_by_label("Joint axis").select_option("Z")
    button("Rotate").click()
    page.get_by_label("Follower 2 output").fill("24")
    angle.fill("180")
    expect(middle).to_have_text("-90°")
    expect(last).to_have_text("150°")
    page.get_by_label("Output ratio", exact=True).fill("80")
    expect(last).to_have_text("75°")
    page.get_by_label("Output ratio", exact=True).fill("40")
    source = page.get_by_label("Follower 2 driven by")
    source.select_option(index=0)
    expect(last).to_have_text("-300°")
    source.select_option(index=1)
    expect(last).to_have_text("150°")
    button("Remove follower 2").click()
    expect(last).to_have_count(0)
    button("+ Add follower").click()
    page.get_by_label("Follower 2 output").fill("0")
    expect(button("Apply motion")).to_be_disabled()
    page.get_by_label("Follower 2 output").fill("24")
    expect(last).to_have_text("150°")
    button("Apply motion").click()
    button("Save project as").click()
    with page.expect_download() as saved:
        button("Download").click()
    assert saved.value.suggested_filename == "Gear train.km"
    button("Sample").click()
    expect(button("Spur gear · 32T")).to_be_visible()
    page.locator("input[type=file]").set_input_files({
        "name":"Three gears.km", "mimeType":"application/octet-stream", "buffer":saved.value.path().read_bytes()})
    button("Open project").click()
    expect(page.get_by_role("heading", name="Three gears.km")).to_be_visible()
    button("Joint motion").click()
    expect(angle).to_have_value("180")
    expect(last).to_have_text("150°")
    button("Cancel motion").click()
    button("Sample").click()
    button("Joint motion").click()
    button("Try 3 gears").click()
    expect(last).to_have_text("75°")
    assert not errors, errors
    page.close()
    print(f"Passed linked gears and project reopen {width}x{height}")


# Start the longer viewer scenarios first. Each case owns its Playwright
# session, Chromium process, browser context and download directory.
RENDERERS = {
    "WebGL": ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    "CPU": ["--disable-webgl"],
}
CASES = [
    ("viewer", backend, width, height)
    for width, height in [(1280, 800), (390, 844), (820, 390)]
    for backend in RENDERERS
] + [
    ("gears", "WebGL", 1280, 800),
    ("gears", "CPU", 390, 844),
] + [
    ("layout", "CPU", width, height)
    for width, height in [(1280, 800), (320, 640), (390, 844), (820, 390)]
]


def run_case(case):
    suite, backend, width, height = case
    start = monotonic()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=RENDERERS[backend])
        try:
            if suite == "viewer":
                check(browser, backend, width, height)
            elif suite == "gears":
                check_gear_train(browser, width, height)
            elif suite == "layout":
                check_layout(browser, width, height)
            else:
                raise ValueError(f"Unknown browser suite {suite}")
        finally:
            browser.close()
    print(f"OK {suite} {backend} {width}x{height} {monotonic() - start:.1f}s", flush=True)
    return case


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workers", type=int, choices=(1, 2, 3, 4),
                        default=3 if os.getenv("GITHUB_ACTIONS") == "true" else 1)
    workers = parser.parse_args().workers
    if not __debug__:
        raise RuntimeError("Browser checks require Python assertions")
    if len(set(CASES)) != 12 or len(CASES) != 12:
        raise RuntimeError("Expected 12 distinct browser scenarios")
    start = monotonic()
    if workers == 1:
        passed = {run_case(case) for case in CASES}
    else:
        with ProcessPoolExecutor(max_workers=workers) as pool:
            futures = {pool.submit(run_case, case): case for case in CASES}
            passed = set()
            for future in as_completed(futures):
                try:
                    passed.add(future.result())
                except Exception as error:
                    raise RuntimeError(f"Browser scenario failed: {futures[future]}") from error
    if passed != set(CASES):
        raise RuntimeError(f"Missing browser results: {set(CASES) - passed}")
    print(f"Verified {len(passed)} browser scenarios with {workers} worker(s) in {monotonic() - start:.1f}s")


if __name__ == "__main__":
    main()
