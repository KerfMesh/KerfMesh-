"""Browser acceptance for the opt-in STEP path with pinned, locally supplied upstream assets."""
import argparse
import json
from urllib.request import urlopen
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://kerfmesh.test/"
REMOTE = "https://raw.githubusercontent.com/sgenoud/replicad/5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c/packages/replicad-opencascadejs/dist/"


def check(browser, args):
    context = browser.new_context(viewport={"width": args.width, "height": 844}, service_workers="block")
    requests = []
    errors = []

    def serve(route):
        url = route.request.url
        if url.startswith(SITE):
            name = url.removeprefix(SITE) or "index.html"
            if name in ("index.html", "step/spacing.step", "step/runtime.js", "step/geometry.js", "step/worker.js",
                        "step/replicad_single.js", "step/reader.wasm.gz"):
                return route.fulfill(path=(args.local or ROOT / "dist") / name)
        if url in [prefix + "replicad_single." + ext for ext in ("js", "wasm")
                   for prefix in (REMOTE, "https://unpkg.com/replicad-opencascadejs@1.2.1/dist/")]:
            requests.append(url)
            if args.system_fetch:
                # Use the executor's configured HTTPS proxy and CA for these exact URLs.
                with urlopen(url, timeout=60) as response:
                    headers = {"Access-Control-Allow-Origin": response.headers["Access-Control-Allow-Origin"]}
                    return route.fulfill(body=response.read(), headers=headers)
            if args.remote:
                return route.continue_()
            return route.fulfill(path=args.assets / url.split("/")[-1], headers={"Access-Control-Allow-Origin": "*"})
        errors.append(url)
        route.abort()

    context.route("**/*", serve)
    context.add_init_script("""window.Worker = class extends Worker {
      constructor(url, options) {
        super(url, options)
        this.addEventListener("message", ({data}) => {
          if (data.linearBytes) window.readerBytes = data.linearBytes
        })
      }
    }""")
    page = context.new_page()
    page.on("requestfailed", lambda request: print(request.url, request.failure, flush=True))
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: print(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(30000)
    page.goto(SITE)

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    button("STEP").click()
    button("Cancel").click()
    assert not requests
    button("STEP").click()
    button("Try STEP sample").click()
    page.locator(".reading, .error").first.wait_for(timeout=120000)
    print(page.locator(".reading, .error").first.inner_text(), flush=True)
    expect(page.locator(".reading")).to_contain_text("Pick first CAD face")
    memory = page.evaluate("window.readerBytes")
    print("Reader linear memory after sample import", memory, flush=True)
    assert 0 < memory <= 128 * 1024 * 1024
    assert len(requests) == 0 if args.local else 2 <= len(requests) <= 4
    assert page.locator("body").evaluate("el => el.scrollWidth <= innerWidth")
    page.get_by_label("Camera view").select_option("top")
    canvas = page.locator("canvas")
    box = canvas.bounding_box()
    scale = min(box["width"], box["height"]) / (47 * 1.24)
    for x in (-18.5, 16.5):
        canvas.click(position={"x": box["width"] / 2 + x * scale, "y": box["height"] / 2})
    expect(page.locator(".reading")).to_contain_text("25.00 mm", timeout=15000)
    expect(page.locator(".reading")).to_contain_text("B-Rep")
    expect(page.locator(".dimension line:not(.halo)")).to_have_count(1)
    page.locator(".inspect summary").click()
    with page.expect_download() as download:
        button("Save JSON").click()
    record = json.loads(download.value.path().read_text())
    assert record["provenance"]["source"] == "brep"
    assert abs(record["distanceMM"] - 25) < 1e-6
    page.locator(".inspect summary").click()
    button("Section").click()
    expect(page.locator(".reading")).to_contain_text("Mesh estimate")
    button("Section").click()
    button("Sample").click()
    expect(page.locator("footer")).to_contain_text("6 / 6 parts")
    picker = page.locator("input[type=file]")
    picker.set_input_files({"name": "empty.stp", "mimeType": "application/step", "buffer": b"bad"})
    button("Open STEP").click()
    expect(page.get_by_role("alert")).to_contain_text("Part 21")
    expect(page.locator("footer")).to_contain_text("6 / 6 parts")
    button("Dismiss error").click()
    picker.set_input_files(str(ROOT / "public/step/spacing.step"))
    button("Open STEP").click()
    expect(page.get_by_role("heading", name="spacing.step")).to_be_visible(timeout=100000)
    expect(page.locator(".reading")).to_contain_text("Pick first CAD face")
    assert not errors, errors
    context.close()
    print("STEP preview passed", args.width, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--assets", type=Path)
    parser.add_argument("--local", type=Path)
    parser.add_argument("--remote", action="store_true")
    parser.add_argument("--system-fetch", action="store_true")
    parser.add_argument("--chromium")
    parser.add_argument("--width", type=int, default=390)
    parser.add_argument("--webgl", action="store_true")
    options = parser.parse_args()
    if not options.local and not options.remote and not options.assets and not options.system_fetch:
        parser.error("Specify --assets or --remote")
    with sync_playwright() as pw:
        flags = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] if options.webgl else ["--disable-webgl"]
        b = pw.chromium.launch(executable_path=options.chromium, args=flags)
        try:
            check(b, options)
        finally:
            b.close()
