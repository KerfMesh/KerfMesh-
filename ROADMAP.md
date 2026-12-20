# KerfMesh roadmap

## v0.1 — Technical prototype
Existing viewer: static GLB/STL import, selection, isolation, visibility history, sample explosion and worker processing. CI validates Node 22 and 24.

## v0.2 — Pilot foundation
- [x] CI build and test matrix
- [x] Vercel build configuration
- [ ] Connect hosting project and verify automatic deployments
- [ ] Responsive monochrome viewer, accessible controls and import errors
- [ ] Browser smoke tests and documented supported input limits

Gate: reproducible build, verified hosted URL, desktop/mobile inspection smoke tests.

## v0.3 — Inspection pilot
Distance measurement with explicit units and snapping semantics; clipping planes; assembly tree with stable session identifiers. Validate against known geometry fixtures. Distinguish mesh inspection from CAD-accurate measurement.

## v0.5 — SDK beta
Separate public SDK contracts from viewer and Three.js adapter; typed commands/events, import adapters, plugin lifecycle, API examples and compatibility tests. Evaluate STEP tessellation and licensing before committing to support.

## v1.0 — Production
Versioned SDK, documented APIs, accessibility, security review, performance budgets, release notes, migration policy and deployment rollback. Define measurable acceptance criteria before release.

## Design principles
Black and white UI with accessible contrast; neutral model shading; browser-first processing; no mandatory backend for local inspection. Preserve existing functionality while evolving the SDK incrementally.

Hosting: Vercel-compatible static build; existing preview remains separate until verified migration. Free hosting eligibility and usage limits must be checked before production use.
