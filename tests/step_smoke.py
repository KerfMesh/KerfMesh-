"""Browser acceptance for the opt-in STEP path with pinned, locally supplied upstream assets."""
import argparse
import csv
import json
import math
import zipfile
import re
from urllib.request import urlopen
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://kerfmesh.test/"
REMOTE = "https://raw.githubusercontent.com/sgenoud/replicad/5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c/packages/replicad-opencascadejs/dist/"


def repeated(source, copies=2):
    """Reuse the entire pair twice, 80 mm apart, with non-sequential STEP labels."""
    records = """
#901 = PRODUCT('Frame','Frame','',(#8));
#902 = PRODUCT_DEFINITION_FORMATION('','',#901);
#903 = PRODUCT_DEFINITION('design','',#902,#9);
#904 = PRODUCT_DEFINITION_SHAPE('','',#903);
#905 = SHAPE_DEFINITION_REPRESENTATION(#904,#906);
#906 = SHAPE_REPRESENTATION('',(#11,#907,#908),#23);
#907 = AXIS2_PLACEMENT_3D('',#12,#13,#14);
#908 = AXIS2_PLACEMENT_3D('',#909,#13,#14);
#909 = CARTESIAN_POINT('',(80.,0.,0.));
#910 = PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(#901));
"""
    placements = [(920, 907, "Left pair"), (940, 908, "Right pair")]
    for i in range(2, copies):
        base = 1000 + 10*i
        records += f"#{base+5} = CARTESIAN_POINT('',({80*i}.,0.,0.));\n"
        records += f"#{base+6} = AXIS2_PLACEMENT_3D('',#{base+5},#13,#14);\n"
        placements.append((base, base+6, f"Pair {i+1}"))
    axes = ",".join(f"#{item[1]}" for item in placements)
    records = records.replace("#907,#908", axes)
    for base, placement, name in placements:
        records += f"""
#{base} = NEXT_ASSEMBLY_USAGE_OCCURRENCE('{base}','{name}','',#903,#5,$);
#{base+1} = PRODUCT_DEFINITION_SHAPE('Placement','',#{base});
#{base+2} = ITEM_DEFINED_TRANSFORMATION('','',#11,#{placement});
#{base+3} = ( REPRESENTATION_RELATIONSHIP('','',#10,#906)
REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(#{base+2})
SHAPE_REPRESENTATION_RELATIONSHIP() );
#{base+4} = CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(#{base+3},#{base+1});
"""
    return source.replace("END-ISO-10303-21;", "").rsplit("ENDSEC;", 1)[0] + records + "ENDSEC;\nEND-ISO-10303-21;\n"


def memory_fixture():
    """360 independent root pairs with distinct Part 21 entity numbers."""
    source = (ROOT / "public/step/spacing.step").read_text()
    header, data = source.split("DATA;")
    body = data.split("ENDSEC;")[0]
    copies = (re.sub(r"#(\d+)", lambda m: "#" + str(i * 262 + int(m[1])), body) for i in range(360))
    return (header + "DATA;" + "".join(copies) + "ENDSEC;\nEND-ISO-10303-21;\n").encode()


def check(browser, args):
    context = browser.new_context(viewport={"width": args.width, "height": 844}, service_workers="block")
    requests = []
    errors = []

    def serve(route):
        url = route.request.url
        if url.startswith(SITE):
            name = url.removeprefix(SITE) or "index.html"
            if name in ("index.html", "step/spacing.step", "step/runtime.js", "step/geometry.js", "step/worker.js",
                        "step/assembly.js", "step/products.js", "step/meshing.js", "step/properties.js",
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

    if args.detail:
        # Metre-scale cylinders generate over a million display triangles at the default detail.
        original = (ROOT / "public/step/spacing.step").read_text()
        fixture = repeated(original.replace("SI_UNIT(.MILLI.,.METRE.)", "SI_UNIT($,.METRE.)"), 170)
        page.locator("input[type=file]").set_input_files(
            {"name": "detail.step", "mimeType": "application/step", "buffer": fixture.encode()})
        button("Open STEP").click()
        page.locator(".reading, .error").first.wait_for(timeout=100000)
        print(page.locator(".reading, .error").first.inner_text(), flush=True)
        expect(page.get_by_role("alert")).to_have_text("Reduced display detail")
        expect(page.locator("footer")).to_contain_text("340 / 340 parts")
        print("Adaptive detail passed", page.locator("footer").inner_text(), flush=True)
        button("Sample").click()
        expect(page.get_by_role("alert")).to_have_count(0)
        assert not errors, errors
        context.close()
        return

    button("STEP").click()
    button("Cancel").click()
    assert not requests
    button("STEP").click()
    button("Try STEP sample").click()
    page.locator(".reading, .error").first.wait_for(timeout=120000)
    print(page.locator(".reading, .error").first.inner_text(), flush=True)
    expect(page.locator(".reading")).to_contain_text("Pick first CAD face")
    footer = page.locator("footer")
    expect(footer).to_contain_text("2 / 2 parts")
    search = page.get_by_role("searchbox")
    button("Spacing assembly").click()
    expect(button("Guide pin")).to_have_count(0)
    search.fill("guide")
    expect(button("Guide pin")).to_be_visible()
    expect(button("Roller")).to_have_count(0)
    search.fill("")
    button("Spacing assembly").click()
    memory = page.evaluate("window.readerBytes")
    print("Reader linear memory after sample import", memory, flush=True)
    assert 0 < memory <= 128 * 1024 * 1024
    assert len(requests) == 0 if args.local else 2 <= len(requests) <= 4
    assert page.locator("body").evaluate("el => el.scrollWidth <= innerWidth")
    page.get_by_label("Camera view").select_option("top")
    canvas = page.locator("canvas")
    box = canvas.bounding_box()
    scale = min(box["width"], box["height"]) / (47 * 1.24)
    canvas.click(position={"x": box["width"] / 2 - 18.5 * scale, "y": box["height"] / 2})
    button("CAD properties").click()
    props = page.get_by_role("dialog", name="CAD properties")
    expect(props).to_contain_text("628.32 mm²", timeout=15000)
    expect(props).to_contain_text("785.40 mm²")
    expect(props).to_contain_text("Cylinder")
    expect(props).to_contain_text("10.00 mm")
    expect(props).to_contain_text("5.00 mm")
    expect(props).to_contain_text("0, 0, 1")
    expect(props).to_contain_text("1,570.80 mm³")
    assert props.evaluate("el => el.scrollWidth <= el.clientWidth")
    density = props.get_by_label("Density · kg/m³", exact=True)
    expect(density).to_have_value("")
    save_properties = button("Export properties JSON")
    density.fill("-1")
    expect(save_properties).to_be_disabled()
    density.fill("7850")
    expect(props).to_contain_text("12.33 g")
    props.get_by_label("Material", exact=True).fill("Grade A")
    expect(props.get_by_label("Part or picked face")).to_be_disabled()
    props.get_by_text("Inertia & gravity", exact=True).click()
    expect(props).to_contain_text("Moment of inertia")
    expect(props).to_contain_text("1.5413e-7")
    button("Zero").click()
    expect(props).to_contain_text("0 N")
    button("Earth · −Z").click()
    expect(props).to_contain_text("0.1209 N")
    button("Apply").click()
    expect(props.get_by_label("Part or picked face")).to_be_enabled()
    props.get_by_label("Property units").select_option("in")
    expect(props).to_contain_text("12.33 g")
    expect(props).to_contain_text(f"{500 * math.pi / 25.4**3:.4f} in³")
    expect(props).to_contain_text("0.3937 in")
    with page.expect_download() as props_download:
        button("Export properties JSON").click()
    saved = json.loads(props_download.value.path().read_text())
    assert saved["source"] == "brep" and saved["partId"] == "step/5/144"
    assert saved["surface"]["kind"] == "cylinder"
    assert math.isclose(saved["surface"]["radiusM"], 0.005)
    assert math.isclose(saved["faceAreaM2"], 200 * math.pi * 1e-6)
    assert math.isclose(saved["axisMomentKgM2"], saved["inertiaKgM2"]["zz"])
    assert len(saved["placement"]["axes"]) == 3
    assert math.isclose(saved["principal"][0]["momentKgM2"], saved["axisMomentKgM2"], rel_tol=1e-6)
    assert saved["material"] == "Grade A"
    assert saved["gravityMps2"] == [0, 0, -9.80665]
    assert math.isclose(saved["weightN"], saved["massKg"] * 9.80665)
    assert math.isclose(saved["inertiaKgM2"]["zz"], saved["massKg"] * 0.005**2 / 2)
    assert saved["densityKgM3"] == 7850
    assert math.isclose(saved["massKg"], 7850 * 500 * math.pi * 1e-9)
    assert math.isclose(saved["surfaceAreaM2"], 250 * math.pi * 1e-6)
    assert math.isclose(saved["solid"]["volumeM3"], 500 * math.pi * 1e-9)
    assert math.dist(saved["solid"]["centerM"], [0, 0, 0.01]) < 1e-9
    props.get_by_label("Property units").select_option("mm")
    props.get_by_role("button", name=re.compile("Use cylinder as joint axis")).click()
    page.get_by_label("Motion scope").select_option("")
    expect(page.get_by_label("Joint axis")).to_have_value("Cylinder")
    angle = page.get_by_label("Angle in degrees", exact=True)
    angle.fill("90")
    button("Apply motion").click()
    button("Measure").click()
    canvas.click(position={"x": box["width"] / 2 - 18.5 * scale, "y": box["height"] / 2})
    button("CAD properties").click()
    expect(props).to_contain_text("Cylinder")
    props.get_by_role("button", name="Assembly mass").click()
    assembly = page.get_by_role("dialog", name="Assembly mass", exact=True)
    expect(assembly).to_be_visible()
    pin = assembly.get_by_role("spinbutton", name=re.compile("Guide pin"))
    roller = assembly.get_by_role("spinbutton", name=re.compile("Roller"))
    expect(pin).to_have_value("7850")
    expect(button("Export mass JSON")).to_be_disabled()
    expect(assembly.get_by_role("textbox", name=re.compile("Guide pin"))).to_have_value("Grade A")
    pin.fill("7850")
    expect(button("Export mass JSON")).to_be_disabled()
    assembly.get_by_role("button", name=re.compile("Copy material from .*Guide pin")).click()
    expect(assembly).to_contain_text("36.50 g")
    expect(roller).to_have_value("7850")
    roller.fill("-1")
    expect(button("Apply")).to_be_disabled()
    expect(button("Export mass JSON")).to_be_disabled()
    roller.fill("2700")
    assembly.get_by_role("textbox", name=re.compile("Roller")).fill("Grade B")
    expect(assembly).to_contain_text("20.64 g")
    expect(assembly).to_contain_text("14.09")
    assert assembly.evaluate("el => el.scrollWidth <= el.clientWidth")
    assembly.get_by_label("Assembly units").select_option("in")
    expect(assembly).to_contain_text("0.5549")
    with page.expect_download() as report_download:
        button("Export mass JSON").click()
    study = json.loads(report_download.value.path().read_text())
    a, b = 500 * math.pi * 1e-9 * 7850, 980 * math.pi * 1e-9 * 2700
    assert math.isclose(study["weightN"], (a+b)*9.80665)
    assert math.isclose(study["gravityForceN"][2], -study["weightN"])
    assert math.isclose(study["inertiaKgM2"]["xy"], -a*b/(a+b)*0.035*0.012)
    assert math.isclose(study["inertiaKgM2"]["zz"], (a*0.005**2+b*0.007**2)/2+a*b/(a+b)*0.037**2)
    assert study["scope"] == "all" and len(study["parts"]) == 2
    assert math.isclose(study["massKg"], a + b)
    assert math.isclose(sum(m["momentKgM2"] for m in study["principal"]),
                        sum(study["inertiaKgM2"][k] for k in ("xx", "yy", "zz")))
    with page.expect_download() as parts_download:
        button("Export parts CSV").click()
    with parts_download.value.path().open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    assert [r["Material"] for r in rows] == ["Grade A", "Grade B"]
    assert math.isclose(sum(float(r["Mass kg"]) for r in rows), a + b)
    assert math.isclose(study["volumeM3"], 1480 * math.pi * 1e-9)
    assert math.dist(study["centerM"], [0.035*b/(a+b), 0.012*b/(a+b), 0.01]) < 1e-9
    assert [p["material"] for p in study["parts"]] == ["Grade A", "Grade B"]
    button("Apply").click()
    page.keyboard.press("Shift+b")
    expect(roller).to_have_value("2700")
    roller.fill("1000")
    page.keyboard.press("Escape")
    expect(assembly).to_be_hidden()
    button("Part properties for Roller").click()
    expect(density).to_have_value("2700")
    expect(props.get_by_label("Material", exact=True)).to_have_value("Grade B")
    density.fill("1000")
    button("Discard").click()
    print("Verified part and assembly gravity, inertia and shared materials", flush=True)
    print("Verified material assignments, total volume, mass and world center", flush=True)
    print("Verified CAD properties and SI export", flush=True)
    canvas.click(position={"x": box["width"] / 2 + 16.5 * scale, "y": box["height"] / 2})
    expect(page.locator(".reading")).to_contain_text("25.00 mm", timeout=15000)
    expect(page.locator(".reading")).to_contain_text("B-Rep")
    expect(page.locator(".dimension line:not(.halo)")).to_have_count(1)
    reference = page.get_by_role("group", name="Analytic references")
    expect(reference).to_contain_text("Axis spacing 37.00 mm")
    expect(reference).to_contain_text("Axis angle 0.00°")
    page.locator(".inspect summary").click()
    expect(page.locator(".fields")).to_contain_text("Ø 14.00 mm")
    page.get_by_label("Display units").select_option("in")
    page.get_by_label("Decimal places").select_option("4")
    expect(reference).to_contain_text("1.4567 in")
    expect(page.locator(".reading")).to_contain_text("0.9843 in")
    with page.expect_download() as download:
        button("Save JSON").click()
    record = json.loads(download.value.path().read_text())
    assert record["provenance"]["source"] == "brep"
    assert abs(record["distanceMM"] - 25) < 1e-6
    assert record["comparison"]["reference"] == "axes"
    assert math.isclose(record["comparison"]["spacingM"], 0.037)
    assert record["comparison"]["angleRad"] == 0
    assert math.isclose(record["features"][1]["surface"]["radiusM"], 0.007)
    assert math.dist(record["features"][1]["surface"]["originM"], [0.035,0.012,0]) < 1e-10
    page.get_by_label("Display units").select_option("mm")
    page.get_by_label("Decimal places").select_option("2")
    print("Verified 37 mm axis spacing and 25 mm face gap, units and JSON", flush=True)
    page.locator(".inspect summary").click()
    refs = [feature["cadFace"] for feature in record["features"]]
    assert [ref["partId"] for ref in refs] == ["step/5/144", "step/5/261"]
    assert record["labels"][0].startswith("Guide pin") and record["labels"][1].startswith("Roller")
    button("Measure").click()
    canvas.click(position={"x": box["width"] / 2 + 16.5 * scale, "y": box["height"] / 2})
    expect(button("Roller")).to_have_attribute("aria-pressed", "true")
    button("Measure").click()
    for x in (-18.5, 16.5):
        canvas.click(position={"x": box["width"] / 2 + x * scale, "y": box["height"] / 2})
    expect(page.locator(".reading")).to_contain_text("25.00 mm", timeout=15000)
    button("Guide pin").click()
    expect(button("Guide pin")).to_have_attribute("aria-pressed", "true")
    button("Isolate").click()
    expect(footer).to_contain_text("1 / 2 parts")
    page.keyboard.press("Shift+b")
    expect(roller).to_have_value("2700")
    expect(assembly).to_contain_text("20.64 g")
    button("Visible only").click()
    expect(assembly).to_contain_text("12.33 g")
    expect(roller).to_have_count(0)
    button("Cancel").click()
    expect(reference).to_have_count(0)
    expect(page.locator(".reading")).to_contain_text("Pick first CAD face")
    page.keyboard.press("Control+s")
    project = page.get_by_role("dialog", name="Save project as")
    expect(project).to_contain_text("2 material assignments")
    project.get_by_label("File name").fill("Drive test")
    with page.expect_download() as captured:
        button("Download").click()
    assert captured.value.suggested_filename == "Drive test.km"
    with zipfile.ZipFile(captured.value.path()) as archive:
        assert archive.testzip() is None
        assert archive.read("source.step") == (ROOT / "public/step/spacing.step").read_bytes()
        inputs = json.loads(archive.read("project.json"))
        assert inputs["motion"]["frame"]["reference"] == "Cylinder"
        assert inputs["motion"]["frame"]["partId"] == "step/5/144"
        assert math.isclose(inputs["motion"]["angleRad"], math.pi / 2)
        assert inputs["version"] == 2 and inputs["gravityMps2"] == [0,0,-9.80665]
        assert len(inputs["hidden"]) == 1 and len(inputs["assignments"]) == 2
    button("Undo").click()
    expect(footer).to_contain_text("2 / 2 parts")
    button("Section").click()
    expect(page.locator(".reading")).to_contain_text("Mesh estimate")
    button("Section").click()
    button("Sample").click()
    expect(page.locator("footer")).to_contain_text("6 / 6 parts")
    picker = page.locator("input[type=file]")
    payload = captured.value.path().read_bytes()
    picker.set_input_files({"name":"Drive test.km", "mimeType":"application/octet-stream", "buffer":payload})
    button("Open project").click()
    expect(page.get_by_role("heading", name="Drive test.km")).to_be_visible(timeout=95000)
    expect(footer).to_contain_text("1 / 2 parts")
    expect(button("Undo")).to_be_disabled()
    page.keyboard.press("Shift+b")
    expect(pin).to_have_value("7850")
    expect(roller).to_have_value("2700")
    expect(assembly).to_contain_text("20.64 g")
    assembly.get_by_text("Inertia & gravity", exact=True).click()
    expect(assembly.get_by_label("Gravity Z")).to_have_value("-9.80665")
    button("Cancel").click()
    page.keyboard.press("Shift+j")
    expect(angle).to_have_value("90")
    expect(page.get_by_label("Joint axis")).to_have_value("Cylinder")
    button("Remove saved motion").click()
    picker.set_input_files({"name":"broken.km","mimeType":"application/octet-stream","buffer":payload[:-3]})
    button("Open project").click()
    expect(page.get_by_role("alert")).to_contain_text("project")
    expect(footer).to_contain_text("1 / 2 parts")
    button("Dismiss error").click()
    print("Verified single-file STEP round trip, gravity, hidden part and failed replacement", flush=True)
    button("Sample").click()
    picker.set_input_files({"name": "empty.stp", "mimeType": "application/step", "buffer": b"bad"})
    button("Open STEP").click()
    expect(page.get_by_role("alert")).to_contain_text("Part 21")
    expect(page.locator("footer")).to_contain_text("6 / 6 parts")
    button("Dismiss error").click()
    picker.set_input_files(str(ROOT / "public/step/spacing.step"))
    button("Open STEP").click()
    expect(page.get_by_role("heading", name="spacing.step")).to_be_visible(timeout=100000)
    expect(page.locator(".reading")).to_contain_text("Pick first CAD face")
    nested = repeated((ROOT / "public/step/spacing.step").read_text())
    picker.set_input_files({"name": "frame.stp", "mimeType": "application/step", "buffer": nested.encode()})
    button("Open STEP").click()
    expect(footer).to_contain_text("4 / 4 parts", timeout=90000)
    page.keyboard.press("Shift+b")
    expect(assembly.get_by_role("spinbutton")).to_have_count(4)
    expect(assembly.get_by_role("spinbutton").first).to_have_value("")
    assembly.get_by_role("spinbutton").first.fill("7850")
    assembly.get_by_role("button", name=re.compile("Copy material from")).first.click()
    expect(assembly).to_contain_text("73.00 g")
    assembly.get_by_label("Assembly units").select_option("mm")
    expect(assembly).to_contain_text("63.18")
    button("Cancel").click()
    button("Left pair").click()
    expect(button("Guide pin")).to_have_count(1)
    button("Guide pin").click()
    page.keyboard.press("Shift+g")
    expect(props).to_contain_text("80.00", timeout=15000)
    expect(props).not_to_contain_text("Picked face area")
    density.fill("1000")
    button("Apply").click()
    target = props.get_by_label("Part or picked face")
    target.select_option(label="1 · Frame / Left pair / Guide pin")
    expect(density).to_have_value("")
    target.select_option(label="3 · Frame / Right pair / Guide pin")
    expect(density).to_have_value("1000")
    target.select_option(label="4 · Frame / Right pair / Roller")
    expect(props).to_contain_text("115.00")
    expect(props).to_contain_text("12.00")
    button("Close properties").click()
    button("Hide").click()
    expect(footer).to_contain_text("3 / 4 parts")
    button("Undo").click()
    button("Left pair").click()
    expect(button("Guide pin")).to_have_count(2)
    page.get_by_label("Camera view").select_option("top")
    box = canvas.bounding_box()
    scale = min(box["width"], box["height"]) / (127 * 1.24)
    for x in (-58.5, 21.5):
        canvas.click(position={"x": box["width"] / 2 + x * scale, "y": box["height"] / 2})
    expect(page.locator(".reading")).to_contain_text("70.00 mm", timeout=15000)
    expect(reference).to_contain_text("Axis spacing 80.00 mm")
    print("Verified placed guide pins, 80 mm axis spacing and 70 mm face gap", flush=True)
    # A valid comment between the assignment and keyword bypasses our limited label reader.
    fallback = (ROOT / "public/step/spacing.step").read_text().replace("#7 = PRODUCT(", "#7 = /* root */ PRODUCT(")
    picker.set_input_files({"name": "anonymous.stp", "mimeType": "application/step", "buffer": fallback.encode()})
    button("Open STEP").click()
    expect(button("Solid 1")).to_be_visible(timeout=90000)
    expect(button("Solid 2")).to_be_visible()
    expect(footer).to_contain_text("2 / 2 parts")
    # Replace the first solid with an open cylindrical sheet, leaving the roller intact.
    sheet = (ROOT / "public/step/spacing.step").read_text()
    sheet = sheet.replace("MANIFOLD_SOLID_BREP('',#38)", "SHELL_BASED_SURFACE_MODEL('',(#38))")
    sheet = sheet.replace("CLOSED_SHELL('',(#39,#127,#131))", "OPEN_SHELL('',(#39))")
    sheet = sheet.replace("ADVANCED_BREP_SHAPE_REPRESENTATION('',(#11,#37)",
                          "MANIFOLD_SURFACE_SHAPE_REPRESENTATION('',(#11,#37)")
    picker.set_input_files({"name": "sheet.step", "mimeType": "application/step", "buffer": sheet.encode()})
    button("Open STEP").click()
    expect(page.get_by_role("heading", name="sheet.step")).to_be_visible(timeout=95000)
    button("Guide pin").click()
    button("CAD properties").click()
    expect(props).to_contain_text("628.32 mm²", timeout=15000)
    expect(props).to_contain_text("Unavailable")
    expect(props.get_by_role("spinbutton")).to_have_count(0)
    button("Done").click()
    page.keyboard.press("Shift+b")
    expect(assembly).to_contain_text("No solid")
    expect(button("Export mass JSON")).to_be_disabled()
    button("Cancel").click()
    print("Verified open surface with no solid volume or assembly mass", flush=True)
    if args.memory:
        data = memory_fixture()
        picker.set_input_files({"name": "many.step", "mimeType": "application/step", "buffer": data})
        button("Open STEP").click()
        expect(footer).to_contain_text("720 / 720 parts", timeout=95000)
        expect(footer).to_contain_text("73,440")
        peak = page.evaluate("window.readerBytes")
        assert 128 * 1024**2 < peak <= 512 * 1024**2
        print("Large assembly passed", len(data), "input bytes,", peak, "linear bytes after import", flush=True)
    assert not errors, errors
    context.close()
    print("STEP preview passed", args.width, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--assets", type=Path)
    parser.add_argument("--local", type=Path)
    parser.add_argument("--detail", action="store_true", help="run the adaptive display regression only")
    parser.add_argument("--memory", action="store_true", help="also load the 720-part memory regression")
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
