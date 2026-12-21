# E6 decision · Optional STEP preview

Scope is a separate browser worker using the Replicad single-thread reader from
[the evaluation](ADR.md). Keep the standard mesh Viewer and its offline build.
Use an explicit opt-in download from upstream and serve no third-party engine
files from the KerfMesh site. Files stay on device. This is an experimental
integration. Commercial redistribution approval remains open.

The upstream [release tree](https://github.com/sgenoud/replicad/tree/5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c/packages/replicad-opencascadejs)
contains the generated files, LGPL-2.1-only license, C++ wrappers and build configuration.
Both single-thread files match the SHA-256 digests of the verified 1.2.1 archive.
Its build command names the [3.1.0 toolchain](https://github.com/taucad/opencascade.js/tree/v3.1.0).
The [dependency lock](https://github.com/taucad/opencascade.js/blob/v3.1.0/DEPS.json)
identifies OCCT 8.0.1 at b8f597c677811d1f9f4d8a97f5ae2825c0353a42,
Emscripten 6.0.5, RapidJSON and FreeType. This is toolchain evidence.
The container digest and complete linked inventory still need independent verification.

Build an in-memory variant from the verified upstream bytes by adjusting the
single WASM memory declaration to 32 MiB initial and 512 MiB maximum. Validate
the original declaration and the output. Never patch user replacements.
Use the SDK for model ownership, cancellation and face references. Require a
known STEP case with a 25 mm curved gap, preserved mesh fallback, bounded input,
no engine traffic before opt-in, deterministic output and no additional npm
runtime packages. Keep normal entry HTML growth below 25 KiB. IGES remains outside this pilot. The assembly preview below extends the first flat import.

## Reproduce or replace the reader

The hosted worker retrieves the individual single-thread JS and WASM files
from the pinned release tree, with an UNPKG fallback. Both must pass the same
SHA-256 checks. The worker changes the memory limits at initialization.
The program code stays unchanged. The limit concerns linear memory alone.
Staging a replacement can briefly run two workers.

For a local copy, use Node 24.24.0 in the repository root and the following
commands. Keep generated third-party files outside the public repository.

```sh
npm ci
npm run build
work="$(mktemp -d)"
npm pack --ignore-scripts --pack-destination "$work" replicad-opencascadejs@1.2.1
tar -xzf "$work/replicad-opencascadejs-1.2.1.tgz" -C "$work" package/dist/replicad_single.js package/dist/replicad_single.wasm
node experiments/occt/prepare.mjs "$work/package/dist" "$work/viewer"
python tests/step_smoke.py --local "$work/viewer"
python -m http.server 8000 --bind 127.0.0.1 --directory "$work/viewer"
```

Visit http://localhost:8000. The private copy loads its own reader even though
the shared dialog describes the hosted download. The script verifies the two
original inputs and checks the output WASM against
`5b7f9ef3491b0d3f418148d238304488f8041cbdf4c7876773fc4f1c7a391407`.
This reproduces packaging
from a pinned binary. A fresh C++ build has not been independently reproduced.

To use your own compatible reader, supply a directory with your trusted
`replicad_single.js` and `replicad_single.wasm` and a new destination.
The local-only flag preserves the replacement WASM without applying any edits.

```sh
node experiments/occt/prepare.mjs ./my-reader "$work/replacement" --replacement
```

The interface needs Emscripten module initialization, an exported linear memory,
the STEP, triangulation and distance bindings in public/step/geometry.js, and
at most 512 MiB of linear memory after import. For a source build see the
[binding configuration and C++ wrappers](https://github.com/sgenoud/replicad/tree/5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c/packages/replicad-opencascadejs/build-config),
[toolchain Dockerfile](https://github.com/taucad/opencascade.js/blob/v3.1.0/Dockerfile),
[OCCT source](https://github.com/Open-Cascade-SAS/OCCT/tree/b8f597c677811d1f9f4d8a97f5ae2825c0353a42),
[LGPL 2.1 text](https://github.com/sgenoud/replicad/blob/5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c/packages/replicad-opencascadejs/LICENSE)
and [OCCT exception](https://github.com/Open-Cascade-SAS/OCCT/blob/b8f597c677811d1f9f4d8a97f5ae2825c0353a42/OCCT_LGPL_EXCEPTION.txt).
Keep user modification and debugging rights intact. Review these materials,
the dependency inventory and corresponding source availability before redistribution.
No commercial license or legal clearance is implied.

## Assembly preview

The pinned binding exposes STEPControl_Reader and lacks STEPCAFControl_Reader.
The worker reads a limited set of Part 21 records for names and structure,
including PRODUCT, its formation and definition, and NEXT_ASSEMBLY_USAGE_OCCURRENCE.
It resolves the original file labels through StepModel and transfers occurrences
with OCCT. A child inherits the parent placement. A product is never assigned
to geometry by textual order, coordinates or a triangle count.

Each named tree must account for every translated native face exactly once.
A match requires native equality, including location and orientation. A failed
match retries with solid boundaries, retaining leftover surfaces. A partition
that still cannot be verified stays combined. Labels are limited to 100
characters, metadata to 10,000 records of less than 8,192 characters each,
and paths to 32 levels with 1,000 total nodes. Complex product encodings,
external references and other character sets may lose labels. Assemblies are
read-only and instance IDs are local to the loaded document.

## Native property queries

Compute area using the adaptive BRepGProp surface integrator. Require one
solid, no loose faces, closed shells and a successful BRepCheck before volume
integration. Use the adaptive volume overload with OnlyClosed. Request a
relative integration precision of 1e-7 and reject larger reported errors.
This is a numerical integration setting and gives no manufacturing tolerance.
The volume centroid assumes uniform density. Unmatched surface groups use
individual face areas and have no verified solid owner.

## Test scope

Use the Playwright setup from README. Run `python tests/step_smoke.py --remote`
for the public download path, `--system-fetch` for a configured system proxy,
or `--assets "$work/package/dist"` for local copies of the pinned upstream files.
Use `--detail --webgl --width 1280` to run a separate test with 170 placed
pairs of metre-scale cylinders. Verify that all 340 parts remain available and
the reduced-detail notice clears on replacement. The display mesher tries
linear deflections of 0.1, 0.5 and 2 mm, with angular settings of 0.5, 0.85 and
1.2 radians respectively. These are display settings, not measurement tolerances.

Add `--memory` to generate 360 copies of the two-cylinder fixture, each with
distinct entities, and load them as one 720-part STEP model. It exercises
translation and the tree above 128 MiB. The copies intentionally share the same
physical coordinates. This test measures linear memory after import, excluding
the browser, renderer, transient buffers and other workers.

The test routes the built static site in memory. It checks opt-in, sample and
file import, distance, download provenance, clipping fallback and error recovery.
The original 25 mm sample in public/step/spacing.step was generated by the
occt-wasm 5.28.0 procedure in fixture.js using 5 and 7 mm cylinders. We renamed the three
product records for display. The browser test reuses this pair in two branches
80 mm apart. The 5 mm guide pins have a 70 mm gap. The test also exercises
generic solid fallback with a comment in the root record.
