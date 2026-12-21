"""Opt-in local fixture. Serve only verified package assets to an isolated Chromium context."""
import argparse
import base64
import hashlib
import subprocess
import tarfile
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ORIGIN = "https://kerfmesh.test/"
WRITER = "LoZcHxUh7+y8jI0OZTR14slZmtqNAB0u6lBDJaCLotu3nfyM8XCBWWtcoYhz/+hdbRNLWZQkCKeIkDFRETDqPQ=="
READER = "nFWkL5+24JiN1sv5fLGhdQr3FKCOLR3PIBkeZJcLm37p4eraEtD7Jueo8dP2BoqClJwb9hTSkf2QMli3GVqhpg=="


def assets(path, digest, folder):
    if hashlib.sha512(path.read_bytes()).digest() != base64.b64decode(digest):
        raise ValueError(f"Unexpected archive content for {path.name}")
    result = {}
    with tarfile.open(path, "r:gz") as archive:
        for item in archive:
            parent, _, name = item.name.rpartition("/")
            if not item.isfile() or parent != "package/dist" or not name.endswith((".js", ".wasm")):
                continue
            if folder == "reader" and not name.startswith("replicad_single."):
                continue
            result[folder + "/" + name] = archive.extractfile(item).read()
    return result


def files(directory):
    routes = assets(directory / "occt-wasm-5.28.0.tgz", WRITER, "writer")
    routes.update(assets(directory / "replicad-opencascadejs-1.2.1.tgz", READER, "reader"))
    with tempfile.TemporaryDirectory() as out:
        subprocess.run(["node", "node_modules/typescript/bin/tsc", "src/sdk/kernel.ts",
                        "--module", "esnext", "--moduleResolution", "bundler", "--target", "es2022",
                        "--strict", "--skipLibCheck", "--outDir", out], cwd=ROOT, check=True)
        routes["sdk/kernel.js"] = (Path(out) / "kernel.js").read_bytes()
        routes["sdk/brep-session"] = (Path(out) / "brep-session.js").read_bytes()
    for name in ("geometry.js", "properties.js", "meshing.js", "assembly.js", "products.js"):
        routes[name] = (ROOT / "public/step" / name).read_bytes()
    for name in ("reader.js", "check.js", "fixture.js"):
        routes[name] = (HERE / name).read_bytes()
    return routes


def probe(args):
    routes = files(args.archives)

    def respond(route):
        url = route.request.url
        if url == ORIGIN:
            return route.fulfill(content_type="text/html", body="<title>KerfMesh OCCT test</title>")
        key = url.removeprefix(ORIGIN)
        if not url.startswith(ORIGIN) or key not in routes:
            return route.abort()
        mime = "application/wasm" if key.endswith(".wasm") else "text/javascript"
        route.fulfill(content_type=mime, body=routes[key])

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium)
        context = browser.new_context(service_workers="block")
        context.route("**/*", respond)
        page = context.new_page()
        page.on("pageerror", lambda error: print("Page error", error))
        page.on("console", lambda msg: print(msg.text) if msg.type == "error" else None)
        try:
            page.goto(ORIGIN)
            for _ in range(args.runs):
                print(page.evaluate("async () => (await import('/check.js')).run()"), flush=True)
        finally:
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("archives", type=Path)
    parser.add_argument("--chromium")
    parser.add_argument("--runs", type=int, choices=range(1, 11), default=1)
    probe(parser.parse_args())
