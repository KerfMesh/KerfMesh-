# Progress and handoff · 21 December 2026

## Main branch

The platform host and retained workspaces are on main at 0524625. The earlier workspace build passed GitHub Actions run 50743328029. The current increment builds on main directly. See the push workflow for the final Node 22/24 and WebGL/CPU results. The hosted preview is separate.

## Command palette and tools

- SDK-01 and UI-01 — each application owns an independent command scope with typed IDs, lifecycle events, disabled reasons, live toggle state, cancellation and teardown.
- Search from the Commands button or Ctrl/⌘ K. Keyboard bindings, contributed toolbar slots and the palette share action handlers. Text entry, file dialogs and the hidden app keep their own input.
- Viewer contributes 16 commands covering inspection, camera, structure and visibility history. Drawing contributes eight, including hiding the inspector and reversing the order of two holes to inspect signed offsets.
- Current registrations are fixed at mount. The existing panels are toggled by commands. Dynamic panel registration, docking, persisted preferences and external plugins remain open.

## Workspace baseline

- HOST-01 and SDK-01 — two bundled applications register against a framework-neutral host. Each visited ID gets its own retained surface. The 3D Viewer keeps its imported model, camera, selection, visibility history and inspection state while Drawing is visible. The theme is shared. Global keyboard actions are limited to the foreground app.
- Viewer receives renderer, sample and reader services from the browser entry point. Existing consumers can still use the SDK facade. Public data and service types are separate from Three.js, Svelte and worker implementations.
- Drawing uses a dimensioned 160 × 100 mm plate fixture, independent of 3D data. Select hole centres, inspect signed offsets and spacing, change units, hide dimensions, zoom, pan and fit. A to C is 134.16 mm. See src/platform/WORKSPACE.md and README.md.
- Retained apps consume memory until the workspace closes. Reload discards both sessions. No general 2D importer, hybrid viewport, simultaneous split view, shared document or untrusted extensions yet.

## Verification

Local Node 24 passed clean dependency installation, all 44 unit tests and the standalone production build with no Svelte diagnostics. The HTML grew from 924,974 to 937,609 bytes (+12,635 bytes against a 25 KiB budget). No package changes. Focused Chromium checks passed for the command and drawing workflows at 1280×800, 820×390, 390×844 and 320×640 with the CPU renderer. The automated browser suite covers the two rendering backends and three standard viewport sizes.

## Next

1. Add document-scoped services with explicit ownership, revisions, lifecycle events and stale-result rejection. Exercise them with file replacement and cancellation.
2. Extend the toolbar slots to panel contributions and user layouts. Add multiple instances and a hybrid sample with explicit document sharing.
3. Evaluate an OCCT WASM worker behind the kernel interface with topology mapping, cancellation, memory and licensing checks. Mesh measurements remain approximate.
4. Preserve the backlog for annotations, reports, Duct Planner, generic routing and engineering validation.

Release gates include physical-device benchmarks, dependency notices, owner choice of outbound license, production deployment verification and independent CAD validation.
