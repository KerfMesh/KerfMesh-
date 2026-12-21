# Progress and handoff · 21 December 2026

## Review baseline

Main at 189f87a contains the platform requirements and v0.4.2 inspection pilot. Draft PR #1 at 6288e6b introduced the registry and single-host lifecycle. Its GitHub Actions run 50740478609 passed. This update combines the two lines of work on the review branch. Check the latest PR checks before merging. The hosted preview is separate.

## Changes in review

- HOST-01 and SDK-01 — two bundled applications register against a framework-neutral host. Each visited ID gets its own retained surface. The 3D Viewer keeps its imported model, camera, selection, visibility history and inspection state while Drawing is visible. The theme is shared. Global keyboard actions are limited to the foreground app.
- Viewer receives renderer, sample and reader services from the browser entry point. Existing consumers can still use the SDK facade. Public data and service types are separate from Three.js, Svelte and worker implementations.
- Drawing uses a dimensioned 160 × 100 mm plate fixture, independent of 3D data. Select hole centres, inspect signed offsets and spacing, change units, hide dimensions, zoom, pan and fit. A to C is 134.16 mm. See src/platform/WORKSPACE.md and README.md.
- Retained apps consume memory until the workspace closes. Reload discards both sessions. No general 2D importer, hybrid viewport, simultaneous split view, shared document or untrusted extensions yet.

## Verification

Local Node 24 dependency installation succeeded. The original registry increment passed 34 tests. The expanded suite passed 39 tests, including isolated hosts, failure recovery, cleanup retry, SI measurements and zoom. The original review build measured 908,198 bytes as standalone HTML. The incremental budget is 35 KiB. The browser suite checks WebGL and CPU across three viewport sizes, including the switch away from an imported STL and back. Use the PR run for final build and browser results.

## Next

1. Introduce typed commands and events with scoped registration, cancellation and disposal. Exercise them with contributed inspection tools and keyboard bindings.
2. Add versioned document services, multiple instances and a hybrid sample with explicit sharing. Keep app-specific state local.
3. Evaluate an OCCT WASM worker behind the kernel interface with topology mapping, cancellation, memory and licensing checks. Mesh measurements remain approximate.
4. Preserve the backlog for annotations, reports, Duct Planner, generic routing and engineering validation.

Release gates include physical-device benchmarks, dependency notices, owner choice of outbound license, production deployment verification and independent CAD validation.
