# KerfMesh roadmap

## v0.1 — Technical prototype
Existing viewer: static GLB/STL import, selection, isolation, visibility history, sample explosion and worker processing. CI validates Node 22 and 24.

## v0.2 — Pilot foundation
- [x] CI build and test matrix
- [x] Vercel build configuration
- [ ] Connect hosting project and verify automatic deployments
- [x] Responsive monochrome viewer, accessible controls and import errors
- [x] Browser smoke tests and documented supported input limits

Gate: reproducible build, verified hosted URL, desktop/mobile inspection smoke tests.

## v0.3 — Inspection pilot
- [x] Straight-line mesh distances in millimetres with surface and vertex picking
- [x] Movable X, Y or Z clipping plane with side reversal and filtered picking
- [x] Expandable GLB group paths and stable identifiers within the open document
- [x] Known geometry checks for scale, snapping, camera changes and clipping

Mesh results depend on tessellation and point placement. Verify critical dimensions in CAD. The next validation step is a representative set of engineering assemblies with load time, peak memory and interaction measurements on phones and desktop browsers.

## v0.4 — Mesh feature measurement
- [x] Mixed surface, vertex, finite boundary segment, planar mesh patch and part selection
- [x] Minimum distance on retained surfaces, nearest endpoints and acute edge or face angles
- [x] Cancelable worker and bounding-box search with known-geometry tests

## v0.4.1 — Perpendicular measurement
- [x] Both projection directions, common normals, extension warnings and line-to-plane angles
- [x] Midpoints and fitted circular rims with hole spacing, feature dimensions and signed offsets
- [x] Display units, decimal places and local JSON export for one reading
- [ ] Saved annotations, multi-reading reports and tolerance checks
- [ ] Validate large industrial assemblies and memory use on physical mobile devices

## v0.5 — Platform foundation
Extract public SDK contracts incrementally; typed commands/events, application registry and lifecycle, independent 2D/3D/hybrid instances, shared workspace, extensible UI and compatibility tests. Preserve all inspection features.

## v0.6 — B-Rep and inspection
OCCT WASM worker proof of concept, STEP/IGES, topology mapping, exact geometry queries within kernel tolerances, persistent annotations and reports. Gate: license review, known geometry tests, memory and cancellation benchmarks.

## v0.7–0.9 — Engineering applications
Prioritize Duct Planner (generic routing, support statics, clash, airflow and reports), 2D drafting, sketch constraints, part modeling, parametric history, assemblies and manufacturing analysis. Sequence by dependencies and validated acceptance criteria. Advanced simulation and CAM remain later milestones.

## v1.0 — Production
Production platform baseline, not full SOLIDWORKS parity. Versioned SDK, documented APIs, accessibility, security review, performance budgets, release notes, migration policy and deployment rollback. Define measurable acceptance criteria before release.

## Design principles
Black and white UI with accessible contrast; neutral model shading; browser-first processing; no mandatory backend for local inspection. Preserve existing functionality while evolving the SDK incrementally.

Hosting: Vercel-compatible static build; existing preview remains separate until verified migration. Free hosting eligibility and usage limits must be checked before production use.
