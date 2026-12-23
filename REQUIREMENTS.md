# Functional requirements
Target backlog; implementation status lives in PROGRESS.md. Original E0–E20 epics remain applicable, including Duct Planner.
| ID | Scope and acceptance |
|---|---|
| HOST-01 | Register and launch independent 2D, 3D, hybrid apps; multiple instances, tabs, split views, disposal and isolation tested. |
| SDK-01 | Framework-neutral typed APIs, commands/events, plugins, examples and versioning; apps cannot import private internals. |
| DOC-01 | Versioned document, SI units, transforms, stable IDs, undo/redo, save/load, migration and crash recovery. |
| IO-01 | STL/OBJ/GLB, STEP/IGES, DXF/SVG via adapters; progress, cancellation, errors, units and export; native proprietary formats only via licensed translators. |
| VIEW-01 | Camera, standard views, thin edges, shaded/wireframe/hidden lines, transparency, hierarchy, hide/isolate, explode, layers, section planes/caps, screenshots. |
| SEL-01 | Vertex, midpoint, edge, face, body, part, assembly, circle/axis, mixed and multiple picks, snapping and filters; topology-aware when available. |
| MEAS-01 | Point/feature/part distances, min/max, perpendicular both directions/common normal, angles, radius/diameter, length/area, XYZ offsets, units, precision, extension warnings, right triangle with all sides and right-angle mark. Test finite vs infinite references, degeneracies and transforms. |
| MEAS-02 | Persistent editable annotations, multiple readings, tolerances, reports; explicit mesh approximation vs kernel tolerance. |
| CAD-01 | Sketch lines/arcs/splines, dimensions, constraints; extrude/cut, revolve, sweep, loft, booleans, fillet/chamfer, shell, offset, patterns, surfaces. |
| CAD-02 | Feature graph, editable parameters, regeneration, topology naming, error recovery, transactions. |
| ASM-01 | Instances, mates, configurations, BOM, collision/clearance, motion. |
| ENG-01 | Mass, centroid, inertia, curvature, thickness, draft, undercut, comparison and manufacturing analysis. |
| DRAFT-01 | 2D layers, dimensions, orthographic/section views, sheet layouts, sheet metal and flat patterns. |
| DUCT-01 | Generic routing and profile catalog, fittings, support placement/suggestions, beam statics, clash, airflow/pressure loss, rule packs, BOM/cut list/support report. Validate against hand calculations and applicable standards. |
| SIM-01 | P0 shared solver SDK: SI body frames, mass/inertia, gravity, forces, torque, contacts/friction, constraints, fixed steps, revisioned results, cancellation, diagnostics and result layers. Validate rigid-body adapter independently; structural, dynamic, thermal and fluid solvers are distinct. |
| ADD-01 | P0 public add-in contract: versioned manifest, lazy activation, independent package, capability grants, scoped commands/panels, explicit shared documents, unload and isolation; host works without Interior Designer. |
| ADD-02 | P0 platform Add-in Manager and launcher accessible from header and command palette; registered/available app list, search/categories, icons, publisher/version, compatibility, capability requirements, lifecycle status, trusted local activation, enable/disable and launch/switch/close; persist preferences, handle unavailable add-ins without data loss. Install/remove only for supported packages; external marketplace gated on security and distribution. |
| INPUT-01 | P0 generic input registry and dockable Recent/Frequent/Pinned/All Inputs tree, stable origin paths and IDs, types/units/constraints/target/revision, locate source, edit/validate/stage/apply via original typed commands, atomic batches, undo and live synchronization. Track committed usage locally, clear/pin, exclude sensitive values, isolate scopes; permission-filtered versioned schema for future AI, no automatic agent execution. All new editable controls register; migrate legacy incrementally. |
| LIB-01 | P0 platform-owned generic component library toolbar and dockable browser: registered providers, search/categories/filters, thumbnails, parameters, favorites/recent, compatible 2D/3D/hybrid content, placement preview/snap/confirm/cancel, unique instances, linked/copy variants, undo and portable pinned definitions. Shared UI/SDK; add-ins contribute content and placement adapters only. Test permissions, multiple apps, empty providers, keyboard/touch and offline. |
| INT-01 | Interior Designer independent hybrid add-in via public SDK only; room and parametric cabinet with real hinge/slider physics, clearance, portable save/reopen, then full design-to-manufacturing workflow. |
| COST-01 | Material-driven budget: derive actual quantities per component from geometry/catalog, material grade/thickness/finish and hardware; editable rates with unit/currency/date provenance, net vs purchase quantities, waste, labor, tax, target budget variance and missing-price warnings. Update on design/material edits and undo, compare alternatives, persist rate snapshots offline, export itemized reports; shared SDK, add-in owns UI. |
| CAP-01–05 | Shared optional lazy camera/reality-capture SDK, calibrated wall/object measurement, editable room reconstruction, confidence, AR placement, local consent and physical-device validation. Manual creation and correction mandatory for empty/furnished/unbuilt rooms, without camera or network; same editable geometry, existing/proposed object distinction, provenance, command undo, Inputs, costing and physics across manual and capture workflows. |
| BIM-01 | Generic architectural entities, stable IDs, levels, openings, parameter regeneration and verified IFC exchange. |
| STR-01 | Separate beam/frame/FEA and modal/dynamic solvers with independently validated loads, convergence, material data and qualified structural review. |
| UI-01 | Original premium monochrome design, docking, command palette, context tools, inspector, shortcuts, accessibility and touch. |
| REVIEW-01 | E26 browser review without a full CAD authoring seat. Provide format and conversion guidance, responsive large-assembly navigation, dimension and clearance checks and revision-aware collaboration. Validate with suppliers and shop-floor reviewers. |
| PERF-01 | Measure first load, memory, frame times on 100k/1M/10M triangle scenes and 500-part assembly; set hardware-specific budgets before release. |
| SEC-01 | Untrusted file limits, plugin permissions, local-first privacy, dependency and license review. |
