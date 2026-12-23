# KerfMesh product acceptance register

**23 December 2026 · Viewer pilot · Release decision — hold production**

| Partial | Planned | Deferred | Example | Accepted |
| ---: | ---: | ---: | ---: | ---: |
| 23 | 9 | 2 | 1 | 0 |

The register covers 35 identifiers. E0–E26 retain their IDs. E27–E34 extend the platform and its independent add-ins. E21 is a design exercise. E19 is optional. E27, E28 and E34 have working preview slices. The five remaining expansion epics are Planned.
The counts describe evidence coverage. They do not measure effort or percent complete.
The highest-risk gaps for a paying Viewer customer are model fidelity, recovery of edits,
repeatable performance and independent user validation. The first product test is whether
a designer can open, isolate, measure, save and reopen a real assembly without losing scale or work.

## Basis and decisions

Crosswalk from *3D Platform SDK Architecture and Epics*, draft of 18 December 2026,
including its later corrections, and *KerfMesh release roadmap* of 20 December.
The design treats the generic SDK as the platform, Viewer as its first product and
Duct Planner as the second. The existing 2D drawing fixture exercises the host.
The original §17 removes CNC from delivery. §18 adds programmatic construction to E6,
§19 adds E24, §20 revises agent hosting, and §31 separates reusable content from layers.
The SDK and UI work must preserve those boundaries. The original story numbers below
identify scope. Additional acceptance criteria are proposed project release gates.

Use [architecture](ARCHITECTURE.md) for contracts, [requirements](REQUIREMENTS.md)
for cross-cutting features, [roadmap](ROADMAP.md) for sequencing and
[progress](PROGRESS.md) for build and test evidence. A checked roadmap item can satisfy
part of an epic. Site version numbers count deployments independently of product milestones.

## How to maintain the register

- **Partial** means at least one implemented slice has evidence. **Planned** means there
  is no usable end-to-end path yet. **Deferred** requires a recorded trigger before work.
  **Example** is outside delivery scope. **Accepted** requires all relevant exit checks,
  the shared gates and a dated decision linked to test evidence for the released revision.
- Update the affected row, evidence, next decision and totals in the same change.
  Record the story ID, fixtures, expected and observed values, limitations and residual
  defects in the progress log. Downgrade an accepted epic when a gate regresses.
- Continuous epics E18, E20 and E23 are reviewed for each candidate. Do not close
  a feature solely because an example loads or because there are many passing tests.
  CI verifies row coverage, status totals and local evidence links. Technical review
  still owns the judgment on correctness and readiness.

## Epic register

### Viewer and platform foundation

| ID | Epic and source scope | State | Current evidence | Next decision and exit checks |
| --- | --- | --- | --- | --- |
| E0 | Foundation and tooling · S0.1–5 | Partial | [Build matrix](.github/workflows/ci.yml) runs strict checks, tests and a static bundle in a single package. | Establish package and layer checks. A clean checkout must build with locked dependencies, reject a forbidden import and a complexity violation, bundle workers and reproduce a benchmark. Document the native workspace decision. |
| E1 | Core runtime · S1.1–5 | Partial | [Studio tests](tests/studio.test.ts) cover isolated sessions, scoped inputs and provider invalidation. [Host tests](tests/platform.test.ts) and [commands](tests/commands.test.ts) exercise trusted registration, lifecycle, dispatch and cancellation. | Add dependency resolution, scheduling, typed errors and INPUT-01 semantic input registry with scoped command bindings. Test duplicate IDs, dependency cycles, failed activation, cancellation under load, disposal during work and zero stale callbacks after remount. |
| E2 | Document model and persistence · S2.1–5 | Partial | [Studio tests](tests/studio.test.ts) cover isolated sessions, scoped inputs and provider invalidation. [Project tests](tests/project.test.ts), [motion versions](tests/motion.test.ts) and [session history](tests/session.test.ts) cover local source bytes, placements, visibility and applied settings. [Annotated projects](tests/cad-revision.test.ts) exercise dimension packets and geometry mismatch. [Recovery tests](tests/inspection-tools.test.ts) cover matching geometry and stale local copies. | Extend transactions to property, transform, layer and annotation edits, including INPUT-01 revision-checked single and batch parameter application. Undo, branch, migrate and reopen repeated instances. Kill the tab during autosave, recover the last committed revision and reject corrupt replacements without changing the open model. |
| E3 | Rendering · S3.1–7 | Partial | [Renderer](src/sdk/three-viewer.ts) and [browser checks](tests/browser_smoke.py) cover on-demand drawing, CPU fallback, selection, section and overlays. [Appearance checks](tests/appearance.test.ts) cover source tints, texture sampling and disposal. [Surface tests](tests/surface.test.ts) cover alpha and depth ordering. [Display mode tests](tests/display-mode.test.ts) cover crease detection, cancellation, shader variants, clipped wires and scoped commands. [Hidden-line checks](tests/hidden-lines.test.ts) cover depth, cutouts, contours and pass cleanup. [Section tests](tests/section-cap.test.ts) check holes, open shells, pattern changes and cancellation. | Verify visible sets and picks on hardware across shaded, edge, wireframe, hidden-line and section modes. Verify clipping, instancing, LOD, result legends and GPU disposal under repeated loads on devices. Record WebGPU evaluation and fallback behavior. |
| E4 | Camera and interaction · S4.1–6 | Partial | [Orbit and pinch checks](tests/interior-interaction.test.ts) cover stable scale and anchors. [Camera](tests/camera.test.ts), [finite features](tests/features.test.ts) and [dimensions](tests/dimension.test.ts) exercise view presets, snapping and projections. | Add box selection, perspective, snapped transforms and app-defined tools. Test mouse, touch, pen and keyboard against the same IDs. Verify finite versus extended feet, occlusion, clipped picks and unit conversion after orbit and zoom. |
| E5 | Import and export · S5.1–6 | Partial | [Mesh tests](tests/viewer.test.ts), [OBJ and format discovery](tests/obj.test.ts) and [STEP fixtures](tests/step_smoke.py) cover STL, static GLB, polygonal OBJ and opt-in STEP. The [multipart glTF tests](tests/gltf.test.ts) cover missing companions, repeated placements, invalid ranges and portable saves. [Appearance tests](tests/appearance.test.ts) cover static glTF, packed channels and embedded GLB. [Project checks](tests/surface.test.ts) cover transparent panel restoration. [Wavefront checks](tests/obj-material.test.ts) cover MTL assignments, diffuse UVs, file recovery and textured project reopen. | Define how hosts extend worker providers. Compare appearance with independent exporters on physical devices and verify exports with an independent reader. Validate IGES separately. Keep native proprietary providers unavailable pending license and fidelity review. |
| E6 | Geometry kernel · S6.1–5 and S18b.1–4 | Partial | [B-Rep contracts](tests/kernel.test.ts) and [OCCT investigation](experiments/occt/ADR.md) cover native queries and tessellation. | Validate against independent files and known solids. Exercise topology invalidation, tolerance, cache keys, cancellation and disposal. Construct and regenerate primitives, profiles, sketches, booleans, fillets and nested placements via the headless API, then reopen and compare geometry. |
| E7 | App 1 · 3D Viewer · S7.1–6 | Partial | [Browser scenarios](tests/browser_smoke.py) cover structure, inspection, history, theme and project reopening. [Annotation tests](tests/annotations.test.ts) verify distances, angles and triangle projection. [Feature checks](tests/feature-dimensions.test.ts) cover saved lengths, radii, diameters, areas, limits and file exchange. [Revision tests](tests/dimension-revision.test.ts) cover mesh remeasurement and incompatible geometry. [Pair checks](tests/pair-revision.test.ts) cover distance methods, angles, anchors and changed limits. [Repair checks](tests/dimension-repair.test.ts) verify new references, rejected picks and subsequent revisions. [Native repair](tests/cad-repair.test.ts) checks STEP face properties, distances, angles, stale picks, provenance and cancellation. [CAD revision tests](tests/cad-revision.test.ts) cover automatic proposals, ambiguity and comparison CSV. [Local references](tests/cad-revision.test.ts) check rotated parts and wire counts. [Inspection tests](tests/inspection-tools.test.ts) cover search, revision totals and tolerance margins. | Complete recent files, drag and drop, layers, generic explosion, screenshots and offline behavior. Run the five-person pilot below. Block release on wrong scale, lost work or silent missing parts. |

### Assembly and engineering

| ID | Epic and source scope | State | Current evidence | Next decision and exit checks |
| --- | --- | --- | --- | --- |
| E8 | Assembly · S8.1–6 | Partial | [Joint tests](tests/dynamics.test.ts) exercise physical stops separately from mesh playback. [Occurrence mapping](tests/products.test.mjs), [motion](tests/motion.test.ts), [current-pose checks](tests/clearance.test.ts), [collision switch](tests/browser_smoke.py), [automatic pair selection](tests/collision-monitor.test.ts), [motion scans](tests/motion-range.test.ts), [slide sweeps](tests/slide-sweep.test.ts) and [rotation sweeps](tests/rotation-sweep.test.ts) cover nested identities, prescribed drives, sampled clearance and first mesh contact over a range. | Independently validate rotational estimates, solid containment, local joint frames, mate conflicts, configurations, patterns and generic explode. Reconcile repeated instances, quantities, materials and masses against a reference BOM. |
| E9 | Physics and simulation framework · S9.1–6 | Partial | [Rigid bodies](tests/dynamics.test.ts) cover load, torque, contact and timestep sensitivity. [Body calculations](tests/physics.test.ts) and position playback are available. [Principal inertia](tests/inspection-tools.test.ts) checks rotation and repeated moments. The joint adapter is limited to one driven box and fixed obstacles. | Define solver inputs and outputs with immutable revisions. Validate gravity, constraints, inertia, friction, restitution and collision proxies against analytic cases. Repeat at half step, bound drift, cancel and replay deterministically, export assumptions and convergence. |
| E10 | Structural support analysis · S10.1–7 | Planned | Depends on E6, E9 and E11. | Validate sections, support type, point and distributed loads against hand calculations and an independent FEA reference. Report reaction equilibrium, bending, stress and deflection errors. Flag unsupported spans, missing limits and underconstrained cases. Keep collapse animation separate. |
| E11 | Materials and catalogue · S11.1–4 | Partial | [Rate tests](tests/interior.test.ts) separate material rates from physical properties. [Assignments](src/lib/materials/index.ts) and [assembly mass](tests/assembly-mass.test.ts) support per-occurrence density and gravity. [Local presets](tests/inspection-tools.test.ts) validate names and densities. | Add versioned material sources, strength, elasticity, thermal data, gauges and rated supports. Round-trip metric and imperial catalogues. Reject invalid units or missing ratings without inventing defaults. Retain provenance on every use. |
| E12 | Room modelling and capture · S12.1–6 | Planned | Requires E2, E4 and E5. | Reproduce a surveyed room with openings, beams and calibrated measurements. Compare manual, imported scan and supported capture paths against the same control distances and declared uncertainty. Reject unknown scale and preserve manual correction. |
| E13 | App 2 · Duct Planner · S13.1–9 | Planned | Requires room, catalogue, assembly, support and airflow services. | Route around a beam, insert elbows, change gauge, place supports and flag clashes. Compare hood development including seams, parts, cut lengths, cost and support schedule with a fabricator's takeoff. Regenerate the report after editing the room. |
| E14 | Airflow and sizing · S14.1–5 | Planned | Needs validated E11 inputs and E13 routes. | Reproduce an independently calculated flow network with fittings, pressure losses and fan operating point. Show units, rule version, jurisdiction and applicability. Flag incomplete data and unavailable fan intersections. Validate any future CFD separately. |

### Delivery, ecosystem and product data

| ID | Epic and source scope | State | Current evidence | Next decision and exit checks |
| --- | --- | --- | --- | --- |
| E15 | Plugin and public SDK · S15.1–5 | Partial | [Studio tests](tests/studio.test.ts) cover isolated sessions, scoped inputs and provider invalidation. [Public entry](src/sdk/index.ts), [headless entry](src/sdk/engineering.ts) and [workspace tests](tests/workspace.test.ts) cover trusted apps. | Build a third-party hybrid app from a scaffold using public imports only. Test adapter registration, permissions, denied access, upgrades, isolation and disposal. Publish version policy, migration samples and compatibility tests; validate ADD-02 platform add-in discovery, lifecycle controls and compatibility states and INPUT-01 public schema registration across independent apps. |
| E16 | UI kit and app shell · S16.1–9 | Partial | [Studio tests](tests/studio.test.ts) cover isolated sessions, scoped inputs and provider invalidation. [Layout](tests/layout.test.ts) and [command palette](src/workspace/CommandPalette.svelte) support a customizable workspace and visibility timeline. | Exercise the common Recent Inputs tree and field editors (INPUT-01), application launcher and Add-in Manager (ADD-02), multiple instances and split views, application-contributed panels and commands, separate layers and grouped history. Verify both themes, localization, keyboard, screen reader and touch. Supply a runnable plain-HTML sample and playground for each published component. |
| E17 | Packaging and distribution · S17.1–5 | Partial | [Build](vite.config.ts) and [deployment instructions](README.md) cover a static browser application. STEP still needs the reader. | Test hosted headers, worker startup, offline cache, rollback and recovery without isolation. Audit dependency notices. Validate signed desktop install, native file handling, upgrade and crash-report consent before desktop distribution. |
| E18 | Performance and quality · S18.1–4 | Partial | [STEP memory scenario](tests/step_smoke.py) and [mesh regression cases](tests/meshing.test.mjs) cover selected failures. The [CPU benchmark](examples/assembly-benchmark.ts) compares navigation and full detail at 100k and 1M triangles and checks rejection at 10M. [Scene preparation](examples/instance-benchmark.ts) compares WebGL staging with and without instance batches. | Establish named-device baselines and automated regression budgets for the matrix below. Record cold and warm times, memory, frames, cancellation, repeated imports and unsupported limits. |
| E19 | Backend and collaboration · S19.1–4 | Deferred | Optional hosted features await customer need. Local opening stays independent. | Require an owner-approved service and retention policy. Verify tenant isolation, revocation, conversion consent, project version conflicts, metering, billing and deletion. Offline inspection must remain usable on backend failure. |
| E20 | Documentation and AI-assisted workflow · S20.1–3 | Partial | [Contributor guidance](AGENTS.md), [decisions](experiments/occt/ADR.md) and [viewer spec](src/viewer/SPEC.md) exist. | Maintain a contract, invariants, runnable examples and decisions for each public module. Have a new contributor reproduce setup and acceptance tests from a clean checkout. Check docs for drift on every release. |
| E21 | CNC Router example · S21.1–5 | Example | Architecture §17 removed this application from the delivery plan. | Preserve as a reuse question for geometry, materials, toolpaths and solver adapters. No implementation or release credit unless scope is explicitly reopened. |
| E22 | AI agent and third-party API · S22.1–5 | Deferred | Requires stable E2, E6 and E15 interfaces; INPUT-01 provides the machine-readable foundation, without enabling agent execution. | Validate generated operations against a restricted versioned schema. Reject invalid, unauthorized or over-budget operations atomically. Demonstrate undo, replay, caller isolation, rate limits and opt-in hosting. Keep credentials outside client builds. |
| E23 | Spec and test pipeline · S23.1–4 | Partial | [CI](.github/workflows/ci.yml) checks the register and Node 24 build on changes. The daily 08:00 India time run includes unit tests on Node 22/24 and [12 browser scenarios](tests/browser_smoke.py) in isolated sessions. [Register checks](tests/epics.test.mjs) verify scope coverage. | Require each story to link its spec, negative case and acceptance scenario. Run a golden workflow per app, include kernel and performance gates and demonstrate CI rejecting a seeded regression. Review generated tests independently. |
| E24 | Properties and PMI · §19 | Partial | [Native properties](tests/step_smoke.py) and [mass studies](tests/assembly-mass.test.ts) cover selected physical values and inertia. [Placement and parts export](tests/inspection-tools.test.ts) cover rigid frames and missing inputs. | Separate derived mass properties from simulation inputs and BOM metadata. Preserve occurrence overrides, datums, GD&T, surface finish and dimensions through edits, drawings and neutral exports. Flag stale references. Verify repeated-part tensors against independent results. |
| E25 | Content Library · S25.1–6 | Partial | [Drag placement](src/sdk/drag.ts) and the [tray](src/sdk/ui/ComponentTray.svelte) use scoped providers. [Bundled definitions](src/addins/interior/design.ts) support versioned previews, snapping and copies. [Studio tests](tests/studio.test.ts) cover isolated sessions, scoped inputs and provider invalidation. Depends on E2, E6, E8, E15 and E24. The [shared picker](src/workspace/Hub.svelte) accepts trusted definitions. | Implement CatalogProvider and the platform-owned LIB-01 toolbar/picker with searchable starter items, thumbnails, symbols, parameters and versioned properties. Change an elbow diameter, update two linked instances, detach one and verify BOM independence. Enforce provenance and permissions for organization and supplier items. |
| E26 | Engineering Tool Friction (CAD, File Formats & Performance) · S26.1–4 | Partial | [File guide and import report](src/viewer/ImportGuide.svelte) and [routing checks](tests/compatibility.test.ts) cover local formats, STEP preview, selection limits and external conversion guidance. [Assembly checks](tests/assembly-performance.test.ts) verify bounds, picks, culling and timing snapshots. [Instance checks](tests/instance-batches.test.ts) cover geometry reuse, precision rejection and independent selection. [Progressive review checks](tests/navigation-detail.test.ts) cover preview cancellation, recovery and measurements after reduced rendering. [Inspection checks](tests/review.test.ts) cover static gap estimates, tolerance comparisons and sectioned rollers. [Handoff checks](tests/review-package.test.ts) cover local saved views, anchored comments, remeasurement and stale review rejection. Supplier and shop-floor trials remain open. No native proprietary translator is installed. | Demonstrate the four review scenarios below on a permitted customer assembly without requiring the reviewer to own a full CAD authoring seat. |

### Platform expansion and independent add-ins

| ID | Epic and source scope | State | Current evidence | Next decision and exit checks |
| --- | --- | --- | --- | --- |
| E27 | Architectural and BIM SDK · S27.1–4 | Partial | [Room quantities](src/sdk/space.ts) and [fixtures](tests/interior.test.ts) cover rectangular rooms and openings. IFC remains open. | Model walls, slabs, openings, floors and rooms with stable IDs, SI dimensions and parametric regeneration. Round-trip a permitted IFC fixture with units, hierarchy and placements; verify edits, undo and quantities independently. |
| E28 | Interior Designer add-in · S28.1–5 | Partial | [Placement and rendering checks](tests/interior-interaction.test.ts) cover drag previews and orbit fidelity. [Package](src/addins/interior/manifest.ts) and [integration tests](tests/interior.test.ts) cover furnished rooms, joint studies, undo and cost round trips. | Register and lazy-load an independent hybrid application through public APIs. Design a furnished room, check door and drawer sweeps, change finishes, generate views and a live material-driven budget and costed BOM, save and reopen. Unload without changing the Viewer; pilot with an interior designer. |
| E29 | Furniture and modular kitchen add-ins · S29.1–5 | Planned | Depends on E6/E8/E9/E10/E11/E25/E34. | Regenerate parameterized cabinets, wardrobes and hardware; check clearances and motion limits, stability and shelf load with documented inputs; verify panel, edge, drilling and hardware quantities against independent drawings. |
| E30 | Residential Home Designer add-in · S30.1–4 | Planned | Depends on E27/E15/E16 and E28 interoperability. | Create multilevel plans, doors, windows, stairs and roofs; generate elevations and sections; exchange an explicit revision with Interior and structural add-ins without losing identities. Validate room areas and quantities against reference plans. |
| E31 | Structural mechanics and building dynamics SDK · S31.1–5 | Planned | Extends E9/E10/E11; no validated structural solver yet. | Validate beam/frame statics, reactions, deflection, modal frequencies and time-history response against analytical and independent benchmarks. Record convergence, load cases, boundary conditions, material laws, standards and limitations. Engineer review required before construction use. |
| E32 | MEP and routing add-ins · S32.1–4 | Planned | Extends E13/E14 and E27; no new routing engine. | Route duct, plumbing and electrical networks around a reference building; validate clearances, connectivity, schedules and domain-specific sizing using versioned rules. Keep Duct Planner independent. |
| E33 | Environmental simulation SDK · S33.1–4 | Planned | Extends E9/E14; specialized solvers not yet integrated. | Validate daylight, airflow and thermal models separately against documented reference cases; show units, uncertainty, boundary conditions and unsupported cases. Never infer CFD or thermal accuracy from rigid-body physics. |
| E34 | Estimation and manufacturing SDK/add-ins · S34.1–5 | Partial | [Estimate tests](tests/interior.test.ts) verify the two-cabinet fixture, separate occurrences, rounding and incomplete pricing. | Verify material-driven quantities and component budgets, BOM/BOQ, hardware, material, labor, cut lists, grain, edge banding and nesting on known fixtures; independently validate machine-specific CNC outputs before use. Recalculate after edits; keep quotes, work orders and production tracking in add-ins. |

## P0 priority decision — reusable physics and add-in hosting

KerfMesh is the engineering platform only. Interior Designer is the first new commercial add-in target, not a platform feature or replacement for Viewer. The same platform must host mechanical, architectural, furniture, home, structural and Duct Planner add-ins. E15/E16 and E9/E8/E11 are the initial dependency path; E10/E31 structural solvers follow independently. Existing Viewer quality gates and E0–E26 remain in scope. The previous pause on Viewer-specific prescribed motion UI remains; shared physics work is now explicitly prioritized.

- **PHY-01 (E9, P0):** public framework-neutral versioned simulation contracts for bodies (fixed, driven, dynamic), mass, local inertia, colliders, gravity, forces, torque, joints, timestep, cancellation, diagnostics and immutable revisioned result frames. Test without DOM or renderer; reject invalid units, stale revisions and missing inputs. Establish analytic free fall, force and torque cases before adapter integration.
- **PHY-02 (E9/E8, P0):** evaluate Rapier WASM and licenses in an ADR, then add worker adapter, fixed stepping, contacts, friction, restitution, continuous collision where supported and constraints. Test resting bodies, a loaded sliding drawer, a hinge and limits, collision and deterministic repeat with declared tolerances, convergence/time-step sensitivity, cancellation and disposal. Distinguish geometric clearance from physical contact.
- **PHY-03 (E9/E10/E11, P0):** stability/tipping, center-of-mass and support reactions, material data provenance; separate rigid-body simulation from beam/plate/FEA strength. Validate against hand calculations and independent references. Missing material data is not a safe result. Building safety requires qualified review.
- **ADD-01 (E15/E16, P0):** independently packaged, versioned add-in manifest, lazy registration, capability grants, scoped services and contribution points; test load/unload, disabled permissions, multiple instances, public imports only, cross-app state isolation and worker cleanup. Begin with trusted add-ins; external untrusted code requires sandbox review. Host must build and run without Interior Designer installed.
- **INT-01 (E27/E28, P1 after P0 dependencies):** create Interior Designer as an independent hybrid add-in package, not a new core route or hardcoded toolbar. Use common room/geometry, catalog, simulation and document APIs and the platform-owned LIB-01 component picker; first vertical slice: room with a door, one parametric cabinet with a hinged door and sliding drawer, collision/clearance, live material budget (COST-01) and a save/reopen round trip. Publish a standalone package/version and independent acceptance evidence. Full interior parity includes finishes, rendering, plans, elevations, walkthrough, catalog, BOM, pricing, manufacturing and integrations in later increments. No mandatory dedicated server.

### INPUT-01 · Semantic input registry and Recent Inputs tree (E1/E2/E15/E16/E22, P0)

All new editable UI inputs in the platform and add-ins register through the common typed input SDK or an adapter implementing the same contract. Migrate legacy controls incrementally, starting with Viewer and Drawing. A shared dockable Inputs panel offers Recent, Frequent and Pinned tabs, plus an All Inputs tree for discovering permitted fields not yet used. Do not build this from DOM scraping, translated labels or coordinates. The tree represents input origin and semantic ownership, for example App > Document > Feature/Tool > Object/Study > Group > Parameter. Show source breadcrumb and a locate/open-origin action even when a control is inside a dialog. Field IDs and target identities are stable across UI rearrangement; dynamic instances are scoped to their actual document, object and revision. Provide search, expand/collapse, keyboard/touch support and the same field editor semantics as the originating UI.

- **Registry and provenance:** versioned descriptors with namespace, stable field ID, app/instance/document scope, owner/tool/feature path, stable target reference, type, dimension/unit, label, description, constraints, enum choices, dependencies, visibility/read-only state, sensitivity, permissions and typed read/validate/command binding. Add-ins register/unregister descriptors with lifecycle; no domain field hardcoded in the shell. Distinguish document parameters, transient tool inputs and global preferences; read-only derived outputs may be shown as context, never editable. Support numeric, text, enum, boolean, vector, reference and composite editors through extensible schemas.
- **Usage tracking:** count successful committed uses (not keystrokes, passive reads, programmatic refreshes or failed validation); order Recent by last use and Frequent by bounded usage count with recency tie-break; users can pin, unpin, clear/reset and disable history. Store bounded local metadata with explicit scope; current values are read from authoritative state, not stale usage snapshots. Never persist passwords, tokens, sensitive free text or private values in recent history or agent exports. Exclude non-trackable fields with policy; unavailable/unloaded targets are disabled or omitted with explanation. No cross-user or cross-document access by default.
- **Modify and Apply:** edits are staged, typed and validated; show units, current/proposed values, affected objects, dependency errors and stale revisions. Apply through the same command/transaction pipeline as the original control, rechecking scope and permissions immediately before commit. Group dependent edits into an atomic batch within a supported transaction scope; reject unsupported cross-document batches rather than partially commit. Cancel leaves state unchanged, Undo/Redo synchronizes both views, recomputation and notifications occur once per committed transaction. Separate immediate reversible view/preferences changes from explicit model edits; no hidden execution or auto-apply. Keep usage tracking local and separate from portable project contents unless explicitly selected for export.
- **AI-ready contract:** expose a permission-filtered, versioned machine-readable tree and JSON schema for discover/read/propose operations, including canonical units, stable semantic IDs, origin, constraints, target/revision and supported commands. Agent proposals must use the same validation, transaction, preview and approval path as human edits, with caller identity and auditable change records. Never expose secrets or grant arbitrary code/DOM execution; remote agent access and actual execution remain gated by E22, not enabled by this feature. Treat labels and provider data as untrusted descriptions, not instructions.
- **Acceptance:** register gravity, material density and drawing dimensions via independent Viewer/Drawing adapters and a fixture add-in. Commit gravity repeatedly and density once; verify Frequent and Recent differ correctly, tree identifies source and target, pin persists and live values match original control. Stage a valid edit, reject invalid units and stale revision, cancel without effects, apply and undo/redo, and verify a batch containing an invalid value leaves all unchanged. Reload, switch docs/apps, unload provider and check same-named fields never alias. Test secret exclusion, history reset, read-only fields, disabled/denied fields, keyboard/touch, schema version migration and permission-filtered JSON export; verify no agent execution is enabled.

### ADD-02 · Platform Add-in Manager and application launcher (E15/E16, P0)

KerfMesh owns an always-discoverable Apps/Add-ins entry in the workspace header and command palette, including when no optional add-in is loaded. The manager lists registered and discoverable packages from a generic manifest catalog, not a hardcoded list of domain applications. Provide Installed/Available views, search and category filters, icon, name, description, publisher, version, SDK compatibility, requested capabilities and lifecycle status. Distinguish installed/enabled, installed/disabled, available compatible, incompatible, failed, and planned/not yet available. Do not offer Install or Open for planned entries. The launcher shows enabled compatible apps; users can open, switch, create independent instances or close them without losing other app state. Provide explicit enable/disable and installation/removal where supported. Built-in trusted apps may not be removable; show why. Initial release supports trusted local manifests and bundled packages only, with persisted local preferences and lazy activation; external packages and remote marketplace installation are gated on permissions, integrity, sandboxing, distribution and licensing reviews. No dedicated server is required.

Acceptance: discover the manager from desktop and narrow/touch workspace, use keyboard search, list two independent fixture add-ins and existing Viewer/Drawing, register a new manifest without editing the shell, enable/open/switch/close an add-in, disable it and verify its commands/panels/providers disappear and resources are disposed without affecting other apps or deleting project data. Test reload persistence, failed activation and recovery, missing/incompatible versions, duplicate IDs, capability denial, no optional add-ins, explicit document save/close handling and offline availability. Reopen a project with an unavailable add-in and provide a safe non-destructive diagnostic. No claim of marketplace availability or installable Interior Designer before runtime acceptance.

### LIB-01 · Generic component library toolbar (E25/E16/E15, P0 shared add-in foundation)

KerfMesh owns a single reusable component selection toolbar and dockable library browser, not Interior Designer or any other add-in. The platform exposes this as a framework-neutral UI contribution and public SDK contract. Add-ins register content providers, compatible categories, parameter schemas and placement capabilities, never duplicate the selector. The host works with no add-in or no library provider installed.

- **Discovery and browsing:** toolbar action, accessible command palette shortcut, search, categories/tree, filter by compatible active document (2D/3D/hybrid), material/specification, supplier and tags; thumbnails, list/grid views, favourites and recent items. Distinguish component definitions from placed instances. Use lazy/paged results, bounded caches, cancellation and explicit empty/loading/error states. Do not leak private libraries across permissions or app instances.
- **Selection and insertion:** inspect preview, units, parameters (dimensions, material/finish, connectors and optional physics/cost data), source and version. Activate the registered placement tool, click or drag into the viewport, preview ghost geometry, snap/orient and confirm through a command transaction; Escape cancels without partial entities. Use fresh occurrence IDs, support linked definitions or independent copies, undo/redo, replace and parameter editing. The platform delegates domain validation and placement geometry to capability-scoped public adapters; no cabinet-specific types or placement rules in the host. Keyboard/touch alternatives to drag are required.
- **Reusable catalog:** versioned component identity, local/user/project/provider catalogs, provider registration/unregistration, provenance/license and permissions, optional materials, BOM quantities, prices, colliders, mass/inertia and joint metadata. Do not fabricate missing physics or prices. Provider changes must not silently change existing projects; preserve pinned versions or portable snapshots and report unresolved assets. Optional online catalogs do not prevent local insertion or reopening. Users can save authorized reusable components to a local library.
- **Acceptance:** exercise the same toolbar and selection contract with a mechanical fastener, architectural door and 2D symbol from at least two independent providers; search/filter, place twice with unique identities, parameterize, cancel, undo/redo, save/reopen offline and compare quantities. Verify active app compatibility, provider disposal, stale query rejection, denied permission, missing versions, no-provider state and host functioning without Interior Designer. Test keyboard, touch, both themes, independent app scopes and viewport modes. Initial release may use trusted bundled fixture providers; do not claim a production catalog or external asset import until validated.

### COST-01 · Material-driven budget calculator (E34/E11/E25/E28, P1 first add-in release)

KerfMesh exposes a generic costing SDK; Interior Designer owns the budget UI. Each designed component contributes its actual material requirements, dimensions, finish layers and hardware, not merely a flat component price. A cabinet may consume plywood by sheet or area, laminate by area, edge banding by length, hinges by count and handles by count. Floor/wall finishes use net area after openings where applicable. Preserve material grade, thickness, SKU, supplier, rate source/date, currency and purchase unit. No live supplier prices assumed; users can edit or import local rate cards. Missing prices must be explicitly flagged, never silently treated as zero.

- **S34.1 · Quantity takeoff:** extract net quantities from versioned component definitions and geometry; apply explicit waste factors, pack/sheet rounding and chosen procurement method. Aggregate shared materials by compatible SKU, unit and finish without double counting assemblies, children or reused definitions. Show per-component and per-room/project quantities. Distinguish net area from purchasable quantity; nesting is a later validated optimizer.
- **S34.2 · Rates and calculation:** typed unit conversions, decimal/fixed-point currency arithmetic, configurable waste, labor, hardware, transport, installation, discounts, contingency and tax; show each subtotal and the overall budget. Price inputs are user-configured or supplied by a provider with provenance, effective date and currency. Reject incompatible units, negative quantities/rates and mixed currencies without explicit conversion; distinguish partial estimates from complete quotes.
- **S34.3 · Live design feedback:** when size, count, material, finish or rate changes, update affected rows and overall cost against the committed document revision. Support undo/redo, room/component breakdown, target budget and over/under variance, alternative material comparison and a saved rate-card snapshot. Export itemized CSV and printable quotation/report with assumptions; reopen offline with identical totals. No mandatory server.
- **Acceptance fixture:** two cabinet components each using 2 m² plywood at ₹800/m², 1 m² laminate at ₹500/m² and two hinges at ₹100 each, with 10% plywood waste, produces 4.4 m² billable plywood (₹3,520), 2 m² laminate (₹1,000), four hinges (₹400) and ₹4,920 before labor/tax. Switching plywood to ₹600/m² yields ₹4,040; undo returns ₹4,920. Test deleted and resized instances, missing rates, sheet/pack rounding, shared assembly rollups, invalid unit conversions, precision, local persistence and identical export totals. These are synthetic rates, not market quotes.

### E26 · Supplier and shop-floor review

A designer sends a large assembly to a supplier. The reviewer needs to
identify the relevant parts, verify a dimension and clearance, then send
a precise question back against the correct revision in a browser.

- **S26.1 · File access and conversion.** Publish a versioned compatibility
  matrix for direct import, licensed translation, neutral export and
  unsupported files. Test a native assembly with external references and
  a STEP equivalent. Report missing components, units, hierarchy, placements
  and fidelity loss. Offer an actionable fallback and require consent
  before any upload. Local review must work without a conversion service.
- **S26.2 · Large assemblies.** Use the Viewer promotion matrix below,
  including a 500-part case. Record time to first usable view, memory,
  frame times, cancellation and recovery. Test progressive loading,
  repeated components and detail reduction against full-resolution picks.
- **S26.3 · Browser inspection.** A supplier and a shop-floor reviewer each
  open, isolate and section an assembly, read a known dimension and check
  a clearance against agreed tolerances. Show units, revision and whether
  results come from a mesh or the kernel. Record accuracy and task time.
- **S26.4 · Review handoff.** Round-trip a local review package with a
  saved camera, visibility, cut, comment and dimension anchored to part IDs.
  Detect stale references on revision change. Hosted collaboration remains
  conditional on E19, including access control and revocation tests.

These scenarios reuse the existing technical epics. The project makes no
native format support or performance claim until the corresponding fixture
and device results are recorded.

## Required evidence for a feature

Before implementation, name the epic and story, user task, public contract, dependencies,
non-goals, reference fixture, expected value, units, tolerance and cost budget. Inspect
current code and accepted slices before choosing a new story. Record a decision when
a change needs a new adapter, persistent field, dependency or permission.

| Review | Evidence needed before marking a feature accepted |
| --- | --- |
| Correctness | Known geometry or a separately calculated reference, units and coordinate frame, an ordinary case, a boundary and an invalid input. Label mesh estimates, native geometry and simulation predictions separately. Show missing inputs as unavailable. |
| Model integrity | Preserve source bytes and stable instance IDs. Test two placements of one definition, hidden parts, cancel, undo or explicit discard, superseded requests and failed replacement. Verify migration and round trip for persistent changes. |
| Interaction | Keyboard and pointer paths, narrow touch layout, both themes, readable labels, non-color status and recovery after an error. Verify the model, tree and inspector agree. Include accessible alternatives for icon controls. |
| Runtime | Exercise CPU and WebGL where supported. Keep heavy searches off the UI thread. Bound input, memory and time. Prove worker cleanup on cancel, replacement, failure and close. Verify no idle animation or stale result on repeated runs. |
| Architecture | Host and app depend on public contracts. Exercise the operation without Svelte. Document the version, ownership, failure semantics and adapter boundary. Keep product-specific logic out of the kernel. |
| Privacy and distribution | Test local file handling without uploading models. Review new dependencies, notices, licenses and hosted-reader provenance. Use original or authorized fixtures. Record browser build, commit, artifact size, CI result, hosted smoke test, previous working version and rollback method. |

### Viewer promotion checks

1. **Reference import.** A 100 mm fixture must measure within 0.1 mm in each supported format.
   Check unitless input, hierarchy, rotations, repeated placements and bounds before and
   after saving. Missing geometry must be reported. Any silent scale error or data loss blocks promotion.
2. **Usability.** Five independent designers each supply two permitted models.
   At least four complete open, isolate, measure and reopen unassisted. At least nine of
   ten supported files load correctly. Record every failure, its disposition and regression case.
3. **Performance.** Record browser, CPU, GPU, RAM, file bytes, parts and triangles. Collect
   cold and cached first frame, peak memory, median and p95 frame times, cancel latency
   and post-close memory on 100k, 1M, 10M triangle scenes and a 500-part assembly.
   Proposed target is median 30 fps at 1M on an agreed pilot laptop. The 10M scene
   is a stress test. An unsupported import must terminate cleanly. No target is a measured result.
4. **Release.** Repeat with the candidate on the published browser/device matrix,
   including physical mobile devices before claiming mobile support. Verify offline
   project export, upgrade from pilot files, rollback and known limits. Resolve all
   critical defects. Hold any unvalidated format from the supported list.

### E8 / S8.5 acceptance scenario for ASM-03

- Given the current schematic gear example at 90°, check both links. The rounded surface
  gaps are 0.319 mm and 0.325 mm. The independent input/output pair reads 76.324 mm.
  These are regression references for this mesh. A separate analytically spaced plane
  fixture checks 0.100 m within 10⁻⁹ m after a 25 mm translation.
- Change only follower 2's output term to 25. The idler/output pair must report a
  transverse crossing and sort first. Selecting either row updates the ring in the
  viewport. Return to editing and verify that the previous ring disappears.
- Contact, coplanar overlap, a crossing after a touch, containment, malformed data and
  invalid part IDs have independent tests. A nested shell can have a positive surface
  distance. No status certifies solid clearance, swept motion, tooth quality or loading.
- The first implementation covers up to 12 pairs and 100,000 distinct input triangles
  per check with a 30 s timeout. Budget for standalone growth is 32 KiB. No new archive
  version is needed. Findings are temporary and refer only to the current pose.

### E8 / S8.5 acceptance scenario for ASM-04

- The [gear fixture](tests/gear-example.test.ts) with a 25 output term must
  show an idler/output gap of 0.130 mm at 15° and a first sampled crossing
  at 30° for seven samples from 0° to 90°. Match the final single-pose check.
- In the [browser](tests/browser_smoke.py), cancel a scan, retry, inspect
  adjacent positions and change pairs. No stale marker may remain. Verify
  reverse sliding, return to the original draft and a subsequent project reopen.
- The [analytic fixtures](tests/motion-range.test.ts) check clear endpoints
  with a missed crossing, refinement, reverse order, tied minima, stationary
  surfaces, invalid ranges and budget rejection. Keep E8 partial pending
  solid, continuous-motion and assembly validation.
