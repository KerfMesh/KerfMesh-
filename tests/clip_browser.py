"""Exercise imported GLB playback in the standalone viewer. No external assets."""
import json
import os
from pathlib import Path
import struct

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def fixture(animated):
    """One fixed triangle and a second that can slide in either direction."""
    data = bytearray()
    views, accessors = [], []

    def floats(kind, count, values, **bounds):
        block = struct.pack(f"<{len(values)}f", *values)
        index = len(views)
        views.append({"buffer": 0, "byteOffset": len(data), "byteLength": len(block)})
        accessors.append({"bufferView": index, "componentType": 5126, "type": kind,
                          "count": count, **bounds})
        data.extend(block)
        return index

    points = floats("VEC3", 3, [0, 0, 0, 1, 0, 0, 0, 1, 0], min=[0, 0, 0], max=[1, 1, 0])
    model = {
        "asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0, 1]}],
        "nodes": [{"name": "Guide", "mesh": 0},
                  {"name": "Slide", "mesh": 0, "translation": [1.25, 0, 0]}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": points}}]}],
        "bufferViews": views, "accessors": accessors,
    }
    if animated:
        times = floats("SCALAR", 2, [0, 8], min=[0], max=[8])
        model["animations"] = []
        for name, dy in [("Raise", 1), ("Lower", -1)]:
            motion = floats("VEC3", 2, [1.25, 0, 0, 1.25, dy, 0])
            model["animations"].append({
                "name": name, "samplers": [{"input": times, "output": motion}],
                "channels": [{"sampler": 0, "target": {"node": 1, "path": "translation"}}],
            })
    model["buffers"] = [{"byteLength": len(data)}]
    manifest = json.dumps(model).encode()
    manifest += b" " * (-len(manifest) % 4)
    glb = (struct.pack("<4sII", b"glTF", 2, 28 + len(manifest) + len(data))
           + struct.pack("<I4s", len(manifest), b"JSON") + manifest
           + struct.pack("<I4s", len(data), b"BIN\0") + data)
    return {"name": "motion.glb" if animated else "static.glb",
            "mimeType": "model/gltf-binary", "buffer": glb}


def check(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=width < 600)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((ROOT / "dist" / "index.html").as_uri())
    files = page.locator("input[type=file]")
    files.set_input_files(fixture(True))
    dialog = page.locator("dialog[open]")
    canvas = dialog.locator("canvas")
    clock = dialog.get_by_role("slider", name="Animation time")
    reopen = page.locator("article").get_by_role("button", name="Open animation")

    def button(name):
        return dialog.get_by_role("button", name=name, exact=True)

    expect(canvas).to_be_visible()
    if button("Pause").is_visible():
        button("Pause").click()
    button("Restart").click()
    expect(clock).to_have_value("0")
    rest = canvas.screenshot()
    button("Step forward").click()
    expect(clock).not_to_have_value("0")
    midpoint = float(clock.get_attribute("max")) / 2
    clock.fill(f"{midpoint:g}")
    assert float(clock.input_value()) == midpoint
    assert canvas.screenshot() != rest, "Scrubbing left the displayed geometry unchanged"
    button("Play").click()
    page.wait_for_function("([range, from]) => range.valueAsNumber > from",
                           arg=[clock.element_handle(), midpoint])
    button("Pause").click()
    button("Next clip").click()
    expect(dialog).to_contain_text("Lower")
    button("Close animation").click()
    expect(dialog).to_have_count(0)
    reopen.click()
    expect(canvas).to_be_visible()
    expect(button("Play")).to_be_enabled()
    expect(dialog).to_contain_text("Lower")
    button("Close animation").click()

    files.set_input_files(fixture(False))
    expect(page.get_by_role("heading", name="static.glb", exact=True)).to_be_visible()
    expect(dialog).to_have_count(0)
    expect(reopen).to_have_count(0)
    assert not errors, errors
    page.close()
    print(f"GLB clip controls and static replacement passed at {width}x{height}")


if __name__ == "__main__":
    with sync_playwright() as pw:
        for width, height, flags in [
            (1280, 800, ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
            (390, 844, ["--disable-webgl"]),
        ]:
            instance = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=flags)
            try:
                check(instance, width, height)
            finally:
                instance.close()
