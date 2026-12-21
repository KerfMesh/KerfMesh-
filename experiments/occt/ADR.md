# E6 decision · OCCT in a dedicated browser worker

21 December 2026 · Accepted for local evaluation only

## Decision

Use the single-threaded `replicad-opencascadejs@1.2.1` build as the reference
reader in the experiment. It exposes native faces, per-face triangulations,
finite distance and ordered closest points. Use `occt-wasm@5.28.0` only to
generate STEP fixtures. Keep both packages out of the application, lockfile,
published assets and normal CI. The experiment adds no Viewer payload.

For production, first reproduce a minimal build with pinned sources, explicit
license materials and a documented replacement path. Evaluate whether a smaller
initial memory and measured growth can fit the supported phones. Keep the public
Viewer on its current mesh reader until these checks pass.

## Alternatives and evidence

| npm artifact | Single WASM bytes | Finding |
| --- | ---: | --- |
| [replicad-opencascadejs 1.2.1](https://www.npmjs.com/package/replicad-opencascadejs/v/1.2.1) | 22,942,327 | STEP reader and BRepExtrema worked in Chromium. No IGESControl_Reader in its shipped single-thread declaration file. |
| [occt-wasm 5.28.0](https://www.npmjs.com/package/occt-wasm/v/5.28.0) | 21,533,730 | Indexed triangle groups and STEP exchange. The published distanceBetween API returns a scalar. KerfMesh also needs the two points for annotations. |
| [opencascade.js 1.1.1](https://www.npmjs.com/package/opencascade.js/v/1.1.1) | 65,864,037 | The npm release documents OCCT 7.4.0p1. Its size and older baseline make it a lower priority. Inspected only. |

Sizes are uncompressed file lengths. The registry lists reader 1.2.1 on 6 November
2026 and writer 5.28.0 on 15 December 2026. Release dates alone cannot establish
ongoing support. Recheck upstream health and advisories at selection time.

## Distribution review

Inventory from the verified npm archives. No vendor file was modified or committed.
The SHA-512 pins in run.py identify the archives. These establish package identity
only. A source rebuild and comparison are outstanding.

- **Reader** — package author Steve Genoud, gitHead
  `5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c`, LGPL-2.1-only.
  Its manifest names the build image `ghcr.io/taucad/opencascade.js:3.1.0-single-threaded`
  and has no npm runtime dependencies. The archive includes the LGPL text.
  It does not establish the exact OCCT source commit, image digest, embedded
  dependency inventory or a complete corresponding source bundle. Retrieve and
  verify them before distribution. Single WASM SHA-256
  `a9335919fa64bfeaee3e241d3139ad134022682429c6688e20d8ca12093d33d9`.
- **Writer** — [occt-wasm v5.28.0](https://github.com/andymai/occt-wasm/tree/v5.28.0),
  Andy Aragon © 2026, wrapper MIT OR Apache-2.0. SOURCE.txt identifies the
  [OCCT fork](https://github.com/andymai/OCCT/tree/e9a3596c0854df050ce5a07a8da89f3df071c081),
  LGPL-2.1-only WITH OCCT-exception-1.0, and Emscripten 5.0.3. The archive includes
  both wrapper licenses, the LGPL, exception and RapidJSON 1.1.0 MIT notice
  (THL A29 Limited and Milo Yip, 2015). The package declares Comlink ^4.4.2.
  This experiment directly loads the kernel entry and uses its own worker
  messages. It does not install or serve Comlink. Writer WASM SHA-256
  `89dfdffdaa6eb3f56cd186b27c8e10f97a04b921491bac93320851597f595f41`.

Before shipping, verify each linked component and its actual license, retain
copyright and license notices, give visible credit, provide the matching sources,
patches and build or relinking materials, and demonstrate a compatible modified
kernel running locally. Check customer terms for modification and debugging rights.
The OCCT header exception has limited scope. Worker separation alone cannot
establish compliance. Review [OCCT guidance](https://github.com/Open-Cascade-SAS/OCCT/blob/master/dox/introduction/introduction.md)
and [LGPL 2.1 sections 4–6](https://opensource.org/license/LGPL-2.1) with counsel.
No project license or production redistribution approval is granted here.

## Observations and technical limits

Two consecutive headless Chromium runs passed the box, curved gap, cancelled
import, model replacement and stale reference checks. Four fresh reader workers
took 11.91–18.52 s to load and initialize, and 12.38–19.84 s total to open
the generated inputs. The test routed 22.94 MB through local Playwright
interception each time. These are diagnostic timings on a shared executor.
Measure real HTTP caching, compression and device costs separately.

The reader uses OCCT millimetres and converts to SI. Face IDs are valid within
one imported model. The generated compound is deliberately flattened. Reader
linear memory measured 100 MiB per instance. Replacement briefly holds two
instances, plus buffers and browser overhead. Measure real-device peak memory,
startup, repeat imports and failure recovery before inclusion.

The reported tolerance is the larger of the distance algorithm's deflection and
two face tolerances, converted to metres. This setting cannot certify the error
of a translated model. Resolve product units, XCAF assembly instances, transforms, names,
colors, input limits, malformed models, independent fixtures, query cancellation
without losing the open model and IGES in future work.
