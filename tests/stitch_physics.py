"""Exercise real hosted output from npm run build without a development server."""
import os
import re
from playwright.sync_api import expect, sync_playwright
from stitching_pen import ASSET, local_asset

LINK = "https://kerfmesh.test/?demo=stitching-pen&study=physics"


def check(browser, width, height, reduced):
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=True,
                            reduced_motion="reduce" if reduced else "no-preference")
    page.route("**/*", local_asset)
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: requests.append(req.url))
    page.goto(LINK if reduced else LINK.split('&')[0])
    dialog = page.get_by_role("dialog", name="Stitch physics")
    expect(dialog).to_be_visible(timeout=25000)
    status = dialog.get_by_role("status")
    counts = dialog.locator(".metrics b")
    canvas = dialog.locator("canvas")

    def btn(name):
        return dialog.get_by_role("button", name=name, exact=True)

    def checks(n):
        expect(counts.nth(0)).to_have_text(f"{n} / 12")
        expect(counts.nth(1)).to_have_text(str(n))
        expect(counts.nth(2)).to_have_text(f"{4.2*n:.1f} mm")

    if reduced:
        expect(btn("Run 6")).to_be_enabled()
        expect(status).to_contain_text("Ready")
        checks(0)
        before = canvas.screenshot()
        btn("Press once").tap()
        expect(status).to_contain_text("Reloaded", timeout=20000)
        checks(1)
        assert before != canvas.screenshot()
        btn("Press once").tap()
        expect(counts.nth(1)).to_have_text("2", timeout=20000)
        expect(status).to_contain_text("Reloaded")
        checks(2)
        btn("Reset").tap()
        checks(0)
    else:
        expect(btn("Pause")).to_be_enabled()
        btn("Pause").tap()
        expect(btn("Resume")).to_be_enabled()
        btn("Resume").tap()
        expect(counts.nth(0)).to_have_text("6 / 12", timeout=50000)
        checks(6)
        expect(btn("Seam")).to_have_class(re.compile("active"))
        btn("Estimates ⓘ").tap()
        settings = page.get_by_role("dialog", name="Stitch test settings")
        expect(settings).to_contain_text("1.16 / 1.20 N")
        expect(settings).to_contain_text("0.016 mm")
        settings.get_by_role("button", name="Close test settings").tap()
    btn("Slow motion").tap()
    expect(btn("Slow motion")).to_have_attribute("aria-pressed", "true")
    btn("Slow motion").tap()
    for name in ("Drive", "Pen", "Reel", "Pickup", "Below", "Seam", "Needles", "Full cloth", "Cutaway"):
        btn(name).tap()
    for mode, failure in [("Lock wheel", "Wheel locked"), ("Low torque", "Wheel stalled"),
                          ("Remove link A", "Needle A disconnected"), ("Remove link B", "Needle B disconnected"),
                          ("Block slide", "Guide stop contacted"), ("No spreader", "Keeper could not enter"),
                          ("As drawn", "No pinch"), ("Weak jaw", "slipped in jaws"),
                          ("No take-up", "Too much slack"), ("Foot slip", "Feed foot slipped")]:
        btn("Test failures").tap()
        page.get_by_role("button", name=re.compile("^"+mode)).tap()
        expect(status).to_contain_text(failure, timeout=20000)
        expect(counts.nth(0)).to_have_text("0 / 12")
        expect(btn("Press once")).to_be_disabled()
    btn("Test failures").tap()
    page.get_by_role("button", name=re.compile("^Sticky thread")).tap()
    expect(status).to_contain_text("Previous loop still open", timeout=50000)
    checks(1)
    btn("Close physics").tap()
    original = page.get_by_role("dialog", name="Animation preview")
    expect(original.get_by_role("slider")).to_be_enabled()
    original.get_by_role("button", name="Physics").tap()
    expect(dialog).to_be_visible()
    btn("Close physics").tap()
    original.get_by_role("button", name="Close animation").tap()
    expect(page.get_by_role("button", name="Open animation")).to_be_visible()
    assert sum(ASSET in url for url in requests) == 1
    assert not errors, errors
    page.close()
    print(f"Stitch physics passed at {width} × {height}, reduced motion {reduced}", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        for width, height, reduced, args in [
                (390, 844, False, ["--disable-webgl"]),
                (820, 390, True, ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])]:
            with pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=args) as browser:
                check(browser, width, height, reduced)
