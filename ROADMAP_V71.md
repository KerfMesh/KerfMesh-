# v71 · 24 December 2026

This review follows the first 30 unchecked lines on the [v70 roadmap](https://github.com/KerfMesh/KerfMesh-/blob/de846c5862f82c21a911d5d99cc7d19c2df8a67c/ROADMAP.md) in file order. Three increments meet their scoped checks, 22 have partial results and five still need external evidence or setup. Eight further items were outside this batch. The [roadmap](ROADMAP.md) now has 140 of 175 increments checked. The [35 epic acceptance decisions](EPICS.md) remain separate.

| # | Scope | Status | Evidence and remaining work |
| --- | --- | --- | --- |
| 1 | Touch, access, storage and suppliers | Partial | Added focus and coarse pointer styling and tested placement cancellation and recovery limits. Real devices, assistive technology and independent supplier verification remain. |
| 2 | Interior pilot | Partial | Frame reports distinguish movement from settled views and include device pixel ratio and heap data when available. Named devices, more room shapes, supplier revisions and designer feedback remain. |
| 3 | CAP-05 | Partial | Door, window and recess handles share the room edit and undo path. Rectangles and L plans work. Free wall chains, columns and levels remain. |
| 4 | CAP-01 | Partial | Tracked endpoints project a distance guide with a 5 cm to 15 m range. Hit spread is separate from unknown accuracy. Native capture providers and device comparisons remain. |
| 5 | CAP-02 | Partial | Correct a proposed object type and undo it. A unique quarter turn can align a rescan using at least two matching objects. Automatic opening recognition and multi-room registration remain. |
| 6 | CAP-04 | Open | Added a scan privacy reminder. Physical accuracy, privacy and performance trials still require equipment and reference measurements. |
| 7 | INPUT-01 | Done | [Shared inputs](src/sdk/input-groups.ts) handle grouped proposals and filter permissions. [Viewer gravity](src/viewer/registered.ts), density, Drawing and Sketch use live values and scoped history. Tests cover stale edits, invalid batches, undo and legacy metadata. Legacy migration continues. Agent execution stays disabled. |
| 8 | LIB-01 | Done | [Discovery](src/sdk/discovery.ts) rejects cancelled, revoked or stale results. Three trusted fixture providers use the same picker, preview and confirmation in Layout Lab. Tests cover distinct IDs, snap, size, rollback, reopen and quantities. Physical touch trials and external catalogs fall outside this fixture scope. |
| 9 | PHY-03 | Partial | The beam study records material assumptions, reactions and load case. Bearing checks separate lift from compression. Independent material and support tests remain. |
| 10 | Furniture and manufacturing | Partial | Proposed cabinet panels use sheet packing with grain and kerf comparisons, oversize flags and CSV. Fabrication details and separate furniture, home and MEP packages remain. |
| 11 | Structural and environmental | Partial | [Analytical examples](src/sdk/beam-report.ts) cover the first mode of a uniform bare beam and steady 1D conduction. General validated solvers remain. |
| 12 | Automatic deployment | Open | Both build outputs are checked before manual publication. Automatic deployment from main remains unverified. |
| 13 | MEAS-02 | Partial | Import reports distinguish duplicate labels from repeated assembly paths. Seam and frame changes across independent exporters remain. |
| 14 | Large mobile assemblies | Open | Viewer can export timing and memory observations. Physical phone trials and peak memory measurements on industrial data remain. |
| 15 | Hidden lines | Open | Synthetic hidden-line checks and pixel ratio reporting do not establish high-DPI hardware pixel quality. |
| 16 | Section caps | Partial | Generated thin rings test closed sections and broken meshes on three planes. Imported shells, kernel curves and device checks remain. |
| 17 | Distribution review | Partial | [Build inventory](scripts/release-inventory.mjs) records package origins, versions, integrity and notices. Embedded source review, trademarks and the owner's license choice remain. |
| 18 | STEP worker | Partial | Worker checks linear memory on each successful response against the 512 MiB ceiling. Source rebuild, replacement and distribution approval remain. |
| 19 | STEP and IGES | Partial | [Preflight](src/sdk/exchange-audit.ts) examines up to 512 KiB for unit, color and occurrence declarations, skipping comments and quoted text. Assignment, independent topology checks and IGES remain. |
| 20 | Pick comparisons | Partial | [Witness comparison](src/sdk/pick-audit.ts) pairs corresponding CPU and GPU selections in either order. Real hardware, masks and layered exporter cases remain. |
| 21 | Persistence | Partial | Opt-in Viewer autosave keeps source, companions, saved dimensions, visibility, materials and motion in the local project format. Further migrations and native phone pickers remain. |
| 22 | Finite references | Partial | [Arc distances](src/sdk/analytic.ts) project to an oriented plane and clamp to finite endpoints. Imported trimmed geometry, multi-solid references and uncertainty remain. |
| 23 | Independent benchmarking | Open | Analytical and generated cases pass. Independent CAD files, reference results and device benchmarks are still needed. |
| 24 | Command-driven sketch | Done | [Sketch Workshop](src/addins/sketch/SPEC.md) edits a snapped contour, constraints, dimensions, planes and features through reversible commands. Scope is one closed profile with sampled mesh output. |
| 25 | Solid features | Partial | Full revolutions close the seam, handle the axis and export STL. Native topology, booleans, fillets, chamfers and shells remain. |
| 26 | Drawings | Partial | SVG shows sampled overall dimensions, title and tolerance. Section, detail and GD&T workflows remain. |
| 27 | Assemblies and routing | Partial | [Route checks](src/sdk/routing.ts) compare six orthogonal axis orders with obstacle clearance and report blockers. General pathfinding, mates and assembly workflows remain. |
| 28 | Solid validation | Partial | Generated rings exercise containment and volume convergence. Independent assemblies and industrial rotation trials remain. |
| 29 | Bearing and load cases | Partial | Mean bearing pressure drops out for lifted supports. Reports include balance residuals and refinement. Friction, dynamic reactions, strength and fatigue require separate validation. |
| 30 | Solver and results | Partial | A cancellable worker produces a relative deflection map and JSON with inputs, assumptions and solver version. Example board properties require supplier validation. No load rating is provided. |

## Verification

[Workshop tests](tests/workshop.test.ts), [engineering tests](tests/engineering71.test.ts) and [shared document tests](tests/shared-documents.test.ts) cover the new command, provider, geometry and numerical cases. Desktop browser checks exercised the editor, downloads, plan controls, layout placement, panel estimate, shelf study and recovery of a Viewer project with two companion files. Physical XR, phone and hardware GPU trials remain outstanding. Full regression runs at 08:00 India time.
