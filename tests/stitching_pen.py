"""Exercise the stitching pen link against local output from npm run build:hosted."""
from math import isclose
import os
from pathlib import Path
import re
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

HOSTED = Path(__file__).resolve().parents[1] / "hosted"
ASSET = "/examples/stitching-pen.glb"


def local_asset(route):
    url = urlsplit(route.request.url)
    path = (HOSTED / (url.path.lstrip("/") or "index.html")).resolve()
    if url.hostname != "kerfmesh.test" or not path.is_relative_to(HOSTED) or not path.is_file():
        return route.abort()
    route.fulfill(path=path)


def check(browser, origin, width, height, backend, reduced=False):
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=True,
                            reduced_motion="reduce" if reduced else "no-preference")
    page.route("**/*", local_asset)
    requests, errors = [], []
    page.on("request", lambda request: requests.append(urlsplit(request.url).path))
    page.on("pageerror", lambda error: errors.append(str(error)))
    footer = page.locator("main:has(canvas) > footer")
    dialog = page.get_by_role("dialog", name="Animation preview")
    clock = dialog.get_by_role("slider", name="Animation time")

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    page.goto(origin + "/?app=kerfmesh.viewer")
    expect(footer).to_contain_text("6 / 6 parts")
    assert ASSET not in requests, "The ordinary viewer downloaded the pen"
    page.goto(origin + "/?demo=stitching-pen&study=clip")
    expect(footer).to_contain_text("65 / 65 parts", timeout=30000)
    brand = page.locator("header[data-km-toolbar] strong .km-k3d[aria-label='KerfMesh']")
    expect(brand).to_be_visible()
    expect(brand).to_have_attribute("title", "KerfMesh K3D")
    expect(brand).to_have_css("background-image", re.compile(r"k3d-.*webp|data:image/webp"))
    rect = brand.bounding_box()
    assert abs(rect["height"] - rect["width"] * 36 / 47) < 0.1, rect
    expect(brand).to_have_css("border-right-width", "0px")
    expect(clock).to_be_enabled(timeout=30000)
    expect(dialog.locator(".backend")).to_have_text(backend)
    canvas = dialog.locator("canvas")
    if backend == "WebGL":
        assert canvas.evaluate("c => !!c.getContext('webgl2')")
    expect(button("Detail")).to_have_class(re.compile(r"\bactive\b"))
    expect(button("Loop")).to_have_attribute("aria-pressed", "true")
    if reduced:
        expect(button("Play")).to_be_enabled()
        expect(clock).to_have_value("0")
        button("Play").click()
    expect(button("Pause")).to_be_enabled()
    expect(clock).not_to_have_value(clock.input_value())
    button("Pause").click()
    expect(button("Play")).to_be_enabled()
    button("Restart").click()
    rest = canvas.screenshot()
    target = float(clock.get_attribute("max")) / 4
    clock.fill(str(target))
    assert isclose(float(clock.input_value()), target)
    detail = canvas.screenshot()
    assert rest != detail, "The pen did not move after scrubbing"
    button("Full model").click()
    expect(button("Full model")).to_have_class(re.compile(r"\bactive\b"))
    assert detail != canvas.screenshot(), "Full model kept the detail view"
    button("Close animation").click()
    expect(dialog).to_be_hidden()
    expect(button("Open animation")).to_be_visible()
    button("Sample").click()
    expect(footer).to_contain_text("6 / 6 parts")
    expect(button("Open animation")).to_have_count(0)
    assert requests.count(ASSET) == 1, requests
    assert not errors, errors
    page.close()
    print(f"Stitching pen passed at {width}x{height} · {backend} · reduced motion {reduced}")


if __name__ == "__main__":
    origin = "https://kerfmesh.test"
    with sync_playwright() as pw:
        for width, height, backend, flags in [
            (390, 844, "CPU", ["--disable-webgl"]),
            (820, 390, "WebGL", ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
        ]:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=flags)
            try:
                check(browser, origin, width, height, backend)
                if backend == "CPU":
                    check(browser, origin, width, height, backend, reduced=True)
            finally:
                browser.close()
