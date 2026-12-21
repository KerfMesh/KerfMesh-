# Progress and handoff · 21 December 2026

## Main branch

DOC-01 landed directly on main at d6ddf75. Actions run 50751482042 passed Node 22 and 24 and all six WebGL and CPU scenarios. The compact display follow-up keeps the triangle count visible at 320 px. The hosted preview is deployed separately.

## Mesh document and visibility

- DOC-01 — one Viewer-owned SDK session publishes revisioned snapshots. The tree, Viewer and modal share the same document. File replacement starts a new generation, cancels obsolete jobs and rejects late results. Preparation validates new geometry before releasing the current assembly.
- The clock in the footer or Shift+V opens Visibility & history. Selecting Hub and hiding matches in the sample hides two parts in one undoable change. Restore keeps forward history until a new edit. Up to 50 changes are held in memory, with mesh buffers shared across revisions.
- The session covers mesh visibility. The independent drawing, persistent edits, exact B-Rep and STEP/IGES import remain open.

## Command palette and tools

- SDK-01 and UI-01 — each application owns an independent command scope with typed IDs, lifecycle events, disabled reasons, live toggle state, cancellation and teardown.
- Search from the Commands button or Ctrl/⌘ K. Keyboard bindings, contributed toolbar slots and the palette share action handlers. Text entry, file dialogs and the hidden app keep their own input.
- Viewer contributes 17 commands covering inspection, camera, structure and visibility history. Drawing contributes eight, including hiding the inspector and reversing the order of two holes to inspect signed offsets.
- Current registrations are fixed at mount. The existing panels are toggled by commands. Dynamic panel registration, docking, persisted preferences and external plugins remain open.

## Workspace baseline

- HOST-01 and SDK-01 — two bundled applications register against a framework-neutral host. Each visited ID gets its own retained surface. The 3D Viewer keeps its imported model, camera, selection, visibility history and inspection state while Drawing is visible. The theme is shared. Global keyboard actions are limited to the foreground app.
- Viewer receives renderer, sample and reader services from the browser entry point. Existing consumers can still use the SDK facade. Public data and service types are separate from Three.js, Svelte and worker implementations.
- Drawing uses a dimensioned 160 × 100 mm plate fixture, independent of 3D data. Select hole centres, inspect signed offsets and spacing, change units, hide dimensions, zoom, pan and fit. A to C is 134.16 mm. See src/platform/WORKSPACE.md and README.md.
- Retained apps consume memory until the workspace closes. Reload discards both sessions. No general 2D importer, hybrid viewport, simultaneous split view, shared document or untrusted extensions yet.

## Verification

Local Node 24 passed all 51 unit tests. Svelte diagnostics were clean. The standalone HTML grew from 937,609 to 950,818 bytes (+13,209 bytes against a 25 KiB budget). No package changes. The phone-size Chromium check passed the full CPU workflow, including draft, apply, undo, redo, history restore and dismissal. The automated browser suite covers two renderer backends, three viewport sizes and import recovery.

## Next

1. Add adapter registration and explicit document lifetime across multiple views. Define transaction boundaries for edits beyond visibility.
2. Extend the toolbar slots to panel contributions and user layouts. Add multiple instances and a hybrid sample with explicit document sharing.
3. Evaluate an OCCT WASM worker behind the kernel interface with topology mapping, cancellation, memory and licensing checks. Mesh measurements remain approximate.
4. Preserve the backlog for annotations, reports, Duct Planner, generic routing and engineering validation.

Release gates include physical-device benchmarks, dependency notices, owner choice of outbound license, production deployment verification and independent CAD validation.
