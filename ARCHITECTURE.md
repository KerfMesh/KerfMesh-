# KerfMesh architecture — platform evolution

Status: proposed implementation baseline following the original Architecture and Epics draft (18 Dec 2026) and the v0.4.2 inspection pilot. This is a repository-facing summary, not a replacement for the original epic backlog. No proprietary design or code is copied.

## Current baseline

Single Vite/Svelte package. src/sdk contains document visibility history, local import worker, renderer and mesh geometry worker; src/viewer contains UI. Three.js is both rendering implementation and some geometry math. Measurements on tessellated surfaces are approximate. The existing viewer remains a regression baseline. The current pilot registers Viewer and Drawing against one trusted registry. Public measurement data, renderer types and service contracts live in `src/sdk/contracts.ts`. The browser entry point supplies the Three.js/CPU adapter, mesh reader and fixture factory to Viewer. The existing SDK entry point continues to export the original functions.

`ApplicationWorkspace<T>` retains one independent host per visited application ID. Only the foreground panel is visible. Switching preserves model, inspection, zoom and selection state in memory. The browser shell derives its controls from registry metadata and guards global shortcuts. Drawing has its own SI fixture and SVG view. No shared geometry or persistence is implied by switching.

## Command flow

Each bundled app creates a framework-independent `CommandScope` per mounted instance. Its definitions provide typed IDs, optional shortcut and tool placement, live availability and toggle state, and an action. The shell reads immutable metadata. A browser adapter maps unmodified editing contexts and application shortcuts separately. The palette and toolbar both dispatch through the scope, which checks foreground status and command availability again at execution time.

A started action receives an AbortSignal. Subscribers receive completion, cancellation or failure events. Disposal signals all pending actions and releases listeners. Handlers own rollback and must check cancellation before committing asynchronous results. Command lifecycle events describe execution. Only committed document edits enter visibility history.

## Viewer document session

Each Viewer owns one framework-neutral `DocumentSession`. The structure tree, renderer and visibility panel consume the same snapshot. `Assembly` keeps a bounded sequence of hidden ID sets and stable step keys. A snapshot identifies one version by object identity. The generation changes on model replacement and the revision advances on edits, undo, redo and restore. Mesh arrays are borrowed read-only across revisions. A stale draft cannot target a replacement document with reused IDs.

The session signals cancellation on supersession, a competing edit or disposal. A late result cannot reach preparation. The synchronous renderer adapter constructs candidate resources and checks bounds before releasing the existing geometry. This briefly holds both geometries in memory. An accepted replacement starts an empty history and publishes one event to observers. The drawing sample remains independent. Explicit Viewer project snapshots are supported. Automatic persistence and sharing across app instances are pending.

## Target dependency model (L0–L9)

- L0 Host: browser/Tauri adapters, storage, worker, GPU and file capabilities.
- L1 Core: units in SI, IDs, commands/events, registries, jobs, errors and flags.
- L2 Document: canonical 2D/3D entities, assemblies, instances, sketches, layers, materials, annotations, versioned transactions and persistence.
- L3 Geometry: kernel contracts and mesh/B-rep adapters, spatial queries, parametric operations and tessellation.
- L4 Interchange: format plugins produce the common document/geometry representation; no renderer-specific types in public contracts.
- L5 Simulation: generic solver contracts, worker execution, provenance and result layers.
- L6 Render: replaceable Three.js 3D adapter, 2D adapter and hybrid viewport coordination.
- L7 Interaction: selection, cameras, snapping, command-backed tools, tool state machine.
- L8 UI/platform shell: workspace/toolbar/panel/view registry, Web Components and original monochrome design tokens. Svelte may compose the shell; it is not required by core or reusable components.
- L9 Add-ins: independent Viewer, Drawing, Interior Designer, furniture/kitchen, Home Designer, Duct Planner, structural and third-party applications. Domain UI and workflows never belong to the platform core. CNC Router remains an E21 design exercise; manufacturing capabilities are separately scoped under E34.

Dependencies point toward stable lower-level contracts; never from engine to shell or app. Composition root wires adapters. Extract core, document, geometry, mesh and OCCT kernels, import/export, 2D and Three.js renderers, selection, measurement, annotation, simulation, application SDK, workspace, design system and app packages as contracts stabilize. Renderer scenes are derived from canonical documents. Cross-layer imports use explicit public interfaces and CI rules, not deep imports. Current legacy SDK imports are migration debt, not a precedent.

## Application and UI model

Registration declares ID, name and 2D/3D/hybrid mode. The target manifest adds version, capabilities, permissions and lazy entry points. Scoped services should support independent instances, split viewports, cancellation and explicit document sharing. Host lifecycle mounts one app per host and awaits cleanup before switching; multiple hosts may be independent. Future registrations contribute workspaces, commands, panels, tools, shortcuts, importers, solver and catalog providers through typed registries. Start with trusted bundled applications; external code needs permission boundaries, isolation and resource limits before loading.

A shared selection/document state drives interchangeable table/card/tree views, layers and object structure remain distinct, user layout customization is persisted. UI components use native Custom Elements, Shadow DOM and CSS custom properties, runnable HTML examples and accessible keyboard/touch input. Premium black and white identity, neutral model shading, semantic warnings where needed, fine measurement strokes and original iconography/layout. Use established CAD capabilities as functional reference only; no copied artwork, code, documentation or distinctive UI.

## Semantic input registry and Recent Inputs (INPUT-01)

The common SDK provides a framework-independent InputRegistry for platform and add-in controls. Register versioned descriptors and typed command bindings, not DOM element identities. Field identity is a namespaced semantic key plus app/instance/document scope and stable object/feature target; hierarchical origin segments describe the owning tool, panel, object and parameter group. Metadata includes value type, units, constraints, dependencies, editability, sensitivity, capabilities and source-navigation information. Resolve current values from the authoritative document or settings service and capture revision on edit. The platform UI renders the same schema in original panels and the shared Inputs tree using reusable controls. Legacy UI may use adapters during migration. Do not force app-specific model types into the core.

A scoped local usage service records successful committed uses by field identity, tracks last-used and bounded counts, and supports pinned IDs and history deletion/disable. Recent/Frequent/Pinned are filtered views of the same origin tree; All Inputs exposes authorized discoverable fields. Never store credentials or sensitive field values in history; keep usage separate from document content. Unregister subscriptions and invalidate stale results on unload, project replacement or capability changes. Never redirect a stale object field to a similarly named object. UI stages proposals, invokes typed validation and uses the original command scope; commit only after permission and revision rechecks, atomic transaction support and dependency validation. Batch across unsupported scopes is rejected. Apply/undo/redo updates both source and tree through subscriptions. Global preferences and transient tools have explicit scope and persistence policy; read-only derived results are not commands.

The schema is a future AI/automation contract: a permission-filtered snapshot describes semantic IDs, origin tree, canonical units, constraints, dependencies, editable state, current revision and permitted command operations. Future agent proposals go through the same preview, validation, approval and command transaction path with attributable audit metadata; no direct DOM editing, hidden execution or arbitrary code. E22 remains deferred for agent execution and external access. Use opaque stable references, no secret values or private fields in agent output. See INPUT-01 acceptance in EPICS.md.

## Platform Add-in Manager and launcher (ADD-02)

The workspace shell owns the Apps/Add-ins entry and application launcher. A manifest catalog/discovery adapter supplies metadata independently of executable loading; the public registry supplies installed state, SDK compatibility and capability policy. The manager combines those sources in a scoped view model with explicit available, installed/enabled, disabled, incompatible, failed and planned states. The platform handles lifecycle commands through the ADD-01 host: register, enable, activate, switch, close, disable and, only where supported, install/remove. Avoid loading code to render catalog cards. Persist local preferences separately from document data; disabling or removing a package must not delete project content, and must coordinate unsaved documents, unregister contributions, revoke scoped access and dispose workers. Retain a usable shell when no optional app is installed. Initial catalogs contain trusted local manifests; remotely distributed code needs package integrity, permission and isolation review before activation. Domain applications own their metadata and contribute no hardcoded shell routes. See ADD-02 acceptance in EPICS.md.

## Platform component library toolbar (LIB-01)

The host/UI SDK owns the library command, toolbar affordance, dockable browser and reusable picker. E25 CatalogProvider implementations expose asynchronous, cancellable, paged discovery and versioned component definitions through public contracts. Capability-scoped add-ins register providers and placement adapters, allowed document modes/categories, typed parameter definitions and domain validation. The browser uses generic metadata, previews, filters and parameter controls; it never imports domain UI, geometry generators or interior-specific types. Search/cache scope includes workspace, permissions and provider revision; discard stale results and dispose subscriptions on unload. A selected component resolves to an immutable definition/version and validated parameters, then a registered placement tool creates preview geometry and commits fresh occurrence IDs through a document command. Support explicit linked or detached definitions, undo, cancellation, stable version pinning and portable local assets. Domain metadata for material takeoff, optional pricing and physical properties is consumed through E11/E34/E9 contracts; unknown data remains unknown. No mandatory remote service. Test the same picker against independent mechanical, architectural and 2D providers; host can run with zero providers. See LIB-01 acceptance in EPICS.md.

## Platform-only boundary and shared physics (priority decision, 23 December 2026)

KerfMesh is the host and SDK, not an interior design application. Add-ins own their domain schemas, business rules, UI contributions, releases and optional subscription policy. A package declares a stable ID, version, SDK compatibility, entry point, 2D/3D/hybrid mode, requested capabilities and contributed commands/tools/panels. The composition root grants scoped public services and owns lazy load, activation, cancellation, disposal and explicit document sharing. The host must run without any particular add-in installed. Separate packages can initially live in this repository; packaging boundaries, dependency checks and independent builds are required before external distribution. No platform import from an add-in and no deep imports into private host internals. Trusted packages first, untrusted packages only after isolation review.

The reusable L5 simulation SDK is now P0, independent of the existing Viewer motion controls. Extend current headless physics and motion libraries instead of duplicating them. Define versioned SI input snapshots, body/local attachment frames, fixed/kinematic/dynamic modes, mass and inertia, collider provenance, forces/torques, contacts, joints, gravity and material inputs. An adapter exposes capabilities and a cancellable study/step interface; results include immutable poses, reactions where supported, diagnostics, time, tolerances and revision provenance. Workers own solver resources and fixed-step execution; renderer interpolates results but is never the physics authority. Reject stale results, missing material data and unsupported solver requests. No automatic changes to the source CAD/document from simulation.

The trusted demo uses a bounded Rapier WASM adapter for rigid bodies. See the dependency decision in LICENSING.md. Structural solvers remain separate. Separate adapters provide beam/frame statics, FEA, modal/time-history, thermal and airflow calculations. Validate each against independent analytical/numerical cases, record time-step/mesh convergence, limitations and physical-device budgets. Building safety needs applicable standards and qualified engineer review. Keep all design, physics and project workflows local by default; any future server provider is optional and permissioned.

The first new add-in, Interior Designer, consumes common architectural entities, geometry, catalog, material, collision, simulation, document and UI contracts. Its first slice is a room and a cabinet with a hinge and slider, physically simulated within known limits, with explicit fit/clearance checks and portable project reopening. It does not introduce cabinet or interior types into core simulation interfaces. Furniture, Home Designer and Duct Planner reuse the same generic APIs. Existing Viewer remains a regression baseline. See E27–E34 and the priority lane in ROADMAP.md.

## Shared material quantity and costing service

COST-01 is a public framework-neutral SDK service under E34, reusing E11 material and E25 catalog identity and E2 document revisions. Domain add-ins supply quantity takeoff adapters for their component definitions; the service consumes generic immutable quantity records (occurrence ID, material/SKU, grade/finish, quantity, unit, source revision, procurement policy). Keep physical density/elasticity separate from commercial rates. Versioned rate cards map materials and purchase units to currency, unit rate, source and effective date. Use explicit dimensional conversions and decimal or fixed-point money arithmetic, aggregate compatible lines, apply declared waste/pack rules and separately itemize labor, delivery, installation, contingency, discounts and tax. Unknown rates or unresolved quantities make estimates incomplete, not free. Cache by document and rate-card revision, invalidate on relevant edits, prevent assembly/child double counting and preserve undo/reopen reproducibility. Local rate entry/import/export is the default; optional supplier adapters require consent and license review. Interior Designer owns budget panel, target comparisons and quote workflow; no interior types or pricing policy enter the core host. Manufacturing nesting remains separate from estimated waste. See COST-01 acceptance fixture in EPICS.md.

## Shared reality capture and manual room modelling (CAP-01–05)

Expose optional host capture providers for session lifecycle, pose, depth/surface observations, hit tests, calibrated distances and reconstruction. Evaluate supported browser WebXR and native ARCore/Apple RoomPlan or local scan imports. Unknown metric scale is not exact measurement data. Keep calibration, confidence, provenance and observation status explicit. Domain add-ins map reviewed observations to editable canonical SI entities via transactions; the same entities must be constructible manually from typed/tape/laser dimensions and plan tools without camera, network or raw scan. Empty, furnished and unbuilt rooms are equally valid; distinguish existing measured/catalog/proxy objects from proposed additions. Preserve manual overrides and resolve rescan conflicts explicitly. Integrate common InputRegistry, catalog, collision, physics and costing contracts without domain-specific types in capture core. AR overlays are presentation, not geometry authority. Local consented raw assets are optional and deletable; release camera/worker/GPU resources on stop, keep capture modules lazy, validate physical-device accuracy independently and verify dimensions before manufacturing. See CAP-01–05 in EPICS.md.

### Live 3D placement

**CAP-03 · Proposed shared service.** Interior Designer, Duct Planner and Room Services use the same optional Studio session. Add-ins submit stable occurrence IDs, metric geometry, materials, permitted support surfaces, local attachment frames and edit commands. Keep pipe, duct and furniture rules in their add-ins. Load the renderer and capture providers on demand and release sessions, anchors, workers and GPU resources on exit.

- **Place.** Extend [tracking](src/sdk/tracking.ts) with a complete oriented hit pose. Validate scale, surface normal and stability against the reviewed room. Support walls and ceiling undersides as well as floors. Allow manual alignment to known room points when automatic plane classification is uncertain. Never assume a floor hit is a ceiling.
- **Attach.** Save the room ID, revision, surface ID, local transform and attachment offset. Resolve a room-to-session transform with the provider's anchors or a validated tracked reference frame. Share a coherent frame across connected components. Keep transient handles and camera imagery outside the project. Recheck the frame on reset, rescan and reopen.
- **Render.** The current hit-driven callback can return no projection when the reticle misses. Separate continuous tracked view updates from candidate hit tests. Draw each visible solid using the live per-view projection and inverse camera pose, the room-to-session transform and the stored object-to-room transform. Pose updates never mutate the document. Cull out-of-view geometry without deleting it. A missing hit must not clear an attached object.
- **Visibility.** Negotiate tracking, hit testing, anchors and optional depth within a compatible host session. The existing [workspace](src/workspace/suite.svelte.ts) offers tracking and depth separately. Avoid simultaneous camera owners. Use aligned real depth or verified room surfaces for occlusion when available. Report degraded modes and withhold invalid overlays until realignment.

Test the [wall and ceiling camera scene](src/addins/duct/HOOD_CANOPY.md#live-3d-camera-placement) and existing Interior placement with the same provider. Validate each supported device separately. See [anchor guidance](https://developers.google.com/ar/develop/anchors), [depth and occlusion](https://developers.google.com/ar/develop/depth) and [WebXR capability differences](https://developers.google.com/ar/develop/webxr/arcore-comparison).

## Geometry authority

The SDK exposes the initial `BRepKernel` contract and `BRepSession` from `src/sdk/kernel.ts` and the SDK facade. The standalone entry point has no runtime dependency on Three.js, browser workers or Svelte. An adapter advertises formats, accepts an abortable import and returns an owned, immutable model revision. Each instance has a face table and one face index per rendered triangle. Validation runs once on import. A pick uses a constant-time lookup.

Face references are local to a session and generation. The adapter receives the original instance and face IDs with the shape revision. A successful replacement invalidates old references and aborts old queries. Discarded candidates and replaced models release their resources. A finite face-distance query returns ordered world-space witnesses and numerical tolerance in metres, or a diagnostic. This tolerance describes the kernel calculation and carries no manufacturing guarantee.

The optional hosted STEP preview implements this contract in a dedicated module worker. It shares native face traversal with the [experiment](experiments/occt/ADR.md). The browser entry supplies the STEP service only in secure served contexts. Each successful replacement hands the new kernel session to the renderer, which disposes the previous session. A failed candidate retains the prior document. See [the preview decision](experiments/occt/PREVIEW.md). STL, OBJ, glTF and GLB use the mesh worker. CAD face results carry numerical tolerance. Mesh results leave tolerance unknown.

The STEP worker reads a bounded product graph and resolves occurrence entities through the OCCT model's original STEP labels. It composes native placements and checks equality against the full translated face list, including multiplicity. Hashes only narrow candidate sets. The original faces supply both world-space triangulation and distance queries. The renderer receives one triangle map per part and a path of groups for the existing document tree. Session-local paths distinguish repeated subassemblies. Unsupported hierarchy can fall back to solids and unmatched surfaces, or one combined model. This integration does not preserve native colors, metadata or edit history.

The lazy Open CASCADE (OCCT) WASM preview remains subject to distribution and license review. It owns exact topology, analytic geometry and modeling operations. Three.js renders transferable tessellation buffers with triangle/edge/face-to-topology mapping. Do not infer exact surfaces from triangles. CAD references carry document/shape revision and topology identity; reject stale references and handle topology changes explicitly.

Keep mesh geometry and exact B-rep adapters distinct. Public geometry APIs use SI and explicit accuracy provenance, tolerances and unavailable states. Support finite feature minimum distance, perpendicular/common-normal/extension semantics, center/axis spacing, angular relations, properties and persistent annotations with independent analytic fixture validation. STEP/IGES first; proprietary CAD only through properly licensed optional adapters. 2D sketches and constraints feed feature operations through document commands, not direct renderer edits.

### Large assembly rendering (S26.2)

The sample generator produces glTF and binary companion files in memory.
They use the normal document session and worker path. The decoder retains
one world-space triangle stream per occurrence and checks transformed
Float32 positions before returning it. Imported geometry stays immutable.
Each staged mesh caches a local bounding box. The flat scene has an identity
root. Translation and axis scaling preserve exact extents, while rotated
meshes use a vertex scan for fit and size. The CPU renderer rejects only
whole boxes outside the frustum or behind the section plane, exempting
section caps from the plane test. Narrow projected triangles with no
integer sample rows or columns cannot contribute pixels. These decisions
leave source geometry, selection, visibility and face indices intact.

Renderer.load accepts an optional monotonic start time in milliseconds.
Successful replacement resets the viewport's draw meter. Its optional
drawStats() snapshot sorts at most 60 recent durations and counts distinct
model attribute buffers on demand. This excludes textures, worker copies,
driver allocations and other application memory. WebGL timing ends at
submission. CPU timing includes software rasterization. Neither measures
display presentation. No background rendering or telemetry is required.

#### Translated occurrences in shaded WebGL

The glTF and GLB decoder groups placements by primitive identity and the
linear part of their world transform. This preserves material, texture
coordinates and winding. It skips alpha blending to preserve sorting.
The worker checks the translated Float32 result against every world
coordinate before sharing a definition. The maximum accepted per-axis
error is the smaller of 1 µm and 0.001% of the largest coordinate span
from the first corner. A failed match keeps its own draw path. The
worker transfers each buffer once. Matching UV channels share storage.
The repeat hint references the first occurrence's positions and a
translation in metres. Reloading the source rebuilds these transient
hints. File limits still count the full expanded triangle total.

For shaded WebGL the renderer creates one Three.js InstancedMesh per
compatible set. It borrows the first geometry and a visible unselected
member's material. Visibility changes compact the instance matrices and
refresh the bounding sphere. The camera skips batched originals, while
picking rays see individual full-resolution meshes on both layers.
The selected occurrence draws independently. A cut, a non-shaded mode
or an active pose restores individual drawing. Normals are generated
on first use and retained until disposal, so entering these modes can
increase memory. Replacing the model releases instance matrices before
the occurrence geometries and materials. CPU drawing stays individual.

The import report distinguishes matching parts in the document, visible
batched parts, active batches and submitted WebGL calls. A whole batch can
be culled. The call count covers the last shaded frame. Vertex storage
includes inspection positions and allocated normals, excluding placement
matrices. These metrics cannot establish GPU memory or frame rate.

#### Progressive loading and CPU navigation

An optional mesh read callback receives decoded part and triangle counts
plus world bounds in metres. Static glTF and both GLB readers send a
snapshot every 32 parts or 100k additional triangles and a final update
when the threshold was reached. The UI keeps the latest snapshot per
animation frame. These boxes supply a non-interactive loading sketch.
File validation and material resolution can still fail. The GLB path
without embedded images now recognizes repeated geometry with the same
material and linear transform.

The Viewer asks the renderer to prepare large mesh candidates in steps,
yielding after 48 parts or approximately 6 ms between part boundaries.
A single heavy part, final instancing and publication remain synchronous.
Only the current session can install prepared resources. Aborted jobs
discard staged meshes, materials and any batches without editing history.

The CPU worker clusters corners into a 6 × 6 × 6 grid per repeated
definition in assemblies of at least 32 parts and 100k triangles.
Only opaque untextured candidates of at least 160 triangles qualify.
Discard collapsed triangles and skip empty results or savings below 30%.
The extra shared triangle streams have a 2 MiB total limit. They may omit
fine features. Only shaded camera navigation draws them, with a maximum
projected box diagonal of 48 CSS pixels. Exclude selected parts, sections,
measurements and active poses. Request full detail after 160 ms without
camera input. Original meshes stay attached to all picking and geometry
queries. Turning Fast navigation off forces full drawing without unloading
the cached streams. Closing the viewer cancels pending redraws.

### Reviewable STEP face references (MEAS-02)

Dimension JSON v7 adds occurrence-local face hints. The STEP worker
extracts the cumulative origin in metres and the world directions of
the three local axes. Accept only finite right-handed orthonormal frames.
Project world vertices onto those axes relative to the origin before
normalizing. Keep separate world and local caches. Require matching
sorted counts of edge uses for each native wire, including seams. Reject
local hints with missing boundaries, over 64 wires or over 10,000 edge
uses per wire. These checks cannot distinguish every shape change.
Project v4 accepts embedded v7 packets. Retain older coordinate semantics.

Dimension format v6 stores one or two ordered hints on eligible native
readings. A hint contains the path of occurrence names, surface family,
face count and six axis-aligned face extents in thousandths of the part
bounds. Unlike entity IDs, these can survive renumbering, translation and
some size edits. Require one named occurrence and one candidate with those
bounds at both capture and resolution. Reject generated disambiguation
suffixes, incomplete previews and parts above 100,000 triangles. Cache the
bounds by borrowed part identity. The representative triangle supplies
only a label anchor or radial direction.

The current session resolves fresh handles and executes properties or
minimum, checking the analytic family and angle type. The renderer never
derives a CAD value from the shortlist. This is a heuristic and cannot
establish design intent. Suggestions are unchecked, manually replaceable
and subject to a shared review timeout. The comparison CSV contains all
rows, including failures, in canonical units and neutralizes formula-like
text. Manual review remains available for legacy snapshots.

### Local recovery and physical properties

The viewer binds an opt-in dimension writer to one document generation.
Cache the geometry fingerprint and revalidate each nonempty packet before
writing. Check for a changed storage value before replacing it or clearing
it. This is a best-effort check across tabs. Restore through the standard
reader and commit a single list edit. Storage errors stop autosave. The
separate browser material library stores only names and SI densities.
Use copies for assignments so removal never changes an existing study.

Diagonalize each valid symmetric centroidal inertia tensor using scaled
Jacobi rotations. Return ascending moments in kg·m² and world directions,
with null directions for values within 1e-9 of one another relative to
the largest diagonal entry. The scoped CSV keeps repeated occurrences
separate, guards spreadsheet text and leaves unavailable quantities blank.

### Manual native CAD repair (MEAS-02)

On geometry mismatch, expose manual repair for CAD rows, including in
mixed files. Only linked mesh rows use the mesh worker. The Saved list
also supports in-place repair when a tessellation still matches. Face
handles never cross documents. The STEP adapter owns the loaded revision,
verifies its picks by object identity and aborts work when the model closes.

Inspection and repair share the same native reading functions. On review,
query properties or the bounded minimum again using the current session.
Recreate analytic angle directions from the new support surfaces. Require
the recorded kernel and quantity family, reject duplicates and unsupported
angles, and display solver tolerance separately from design limits. A
change to a larger distance tolerance warrants a visible warning. A face
property retains a null solver tolerance. Only newly computed witnesses
and values enter the saved list. The UI holds face labels until review
ends. The serialized dimension stays a snapshot without native handles.

### Manual mesh reference repair (MEAS-02)

The viewer suspends review, clears pending picks and starts a new measurement
on the active document. It holds the original row separately from the draft.
The SDK checks the quantity, ordered snap types, projection method and angle
kind. It builds the candidate through the ordinary save path using fresh
witnesses and links. Only descriptive fields, limits and visibility carry
over. The recorded occurrence name is for comparison only. Cancel retains
the draft. A replacement clears approval for that row, and Add selected
commits all approved rows together. Switching documents drops the draft.
The existing v4 and v5 file formats and worker budgets are unchanged.

### Two-feature revision review (MEAS-02)

The geometry worker captures two ordered references during a mesh
comparison. Each identifies the occurrence, snap mode, seed and ordered
connectivity. A boundary pick includes its resolved outline. Edge picks
retain a segment fraction. Faces, surface points, vertices and viewport
part picks use barycentric coordinates on a seed triangle. A tree part
pick recomputes the box center and nearest surface. Midpoints and rim
centers come from the revised geometry.

Review resolves both picks on the current geometry, verifies both
references, then uses the same minimum, projection, common normal and
angle calculations as live measurement. Unavailable projections stay
unavailable. Results preserve the original order, method, units and
limits. New positions, triangle legs and angular directions replace the
previous geometry only in accepted proposals. One pair at a time uses
up to two worker-owned position copies. Both picks share a copy when
they use the same stream. The review timeout covers the entire list.

### Explicit mesh revision review (MEAS-02)

The mesh worker assigns exact welded vertices first-appearance indices
and records the ordered triangle connectivity together with a sorted
boundary signature, seed triangle and quantity family. Position changes
can preserve this reference. Segment and rim queries use a seed segment
midpoint. The face query uses a point inside the revised seed triangle.
The resolved boundary and connectivity must still match. Part ID, name
and assembly path must also agree. Neither triangle identity nor a numeric
match proves engineering intent, so every proposal requires user review.
No nearest-feature search or CAD face index matching crosses revisions.

The standard SDK reader rejects mismatched geometry. The separate review
reader validates recorded data for comparison and never writes it into
the current document. Only approved, freshly computed candidates can
enter the list. Each preserves its title, notes, visibility and limits.
A failed check or cancellation leaves the open list untouched. The
source file stays unchanged. Single links require dimension JSON v4, paired links v5.

### Single feature annotations (MEAS-02)

Mesh preview produces SI feature information and dimension choices in
display-independent mm or mm². The worker captures the selected edge
endpoints or a rim direction before applying the outline display budget.
A fitted radius uses a point on the fit. Diameter spans opposing points.
Area uses a single pick anchor, represented by coincident endpoints for
the projector. Only the face resolver can offer a mesh area annotation.

The first CAD face requests its properties through the existing session.
An additional pick, reset or hide cancels pending results. A failed
property lookup still allows two-face comparison. Cylinder and sphere
sizes use the analytic surface, with the displayed hit determining radial
direction. CAD face properties report no solver tolerance. The renderer
does not infer one from the display mesh. No native references enter the
saved dimensions file.

The optional feature field identifies length, radius, diameter or area.
A file with single features and no mesh links uses version 3. Unlinked pair-only files remain
version 2. The reader verifies witness lengths, occurrence identity,
quantity and limit units before appending the list. Areas are snapshots
checked for validity, without reconstructing the original face. The
project archive and document history are unchanged.

### Saved angle and triangle geometry (MEAS-02)

Version 2 of the local dimensions JSON adds a perpendicular foot index,
a world-space base in metres and the facet flag. Loading verifies all
three lengths and the right-triangle relation. Version 1 records lack
the third point. They retain their numeric values without an invented
base. Loading still requires matching assembly geometry.

An angular annotation retains the two occurrence witnesses for placement,
two unit directions and a reference type. Lines and axes use their
directions. Planes use normals. A mixed comparison places the line or
axis first and uses its projection on the plane. The label shows the
smaller unsigned angle in degrees. Its optional nominal and tolerance
are separate from length limits. The CSV leaves the distance and mm
limit cells empty for angular records. Reopening verifies consistency
between the directions and angle without invoking a new CAD query.

The orthographic renderer projects witness positions, triangle bases
and angle directions together. Arc glyphs sit at the witness midpoint
and depict the directions at a common scale. Projected angles can be
foreshortened. Edge-on and degenerate views omit ambiguous marks.
The list retains measurements when overlay labels cannot fit.

### Saved distance annotations (MEAS-02)

The mesh tool publishes its chosen projection endpoints. The CAD tool
uses the kernel witnesses. Both supply occurrence IDs and positions in
metres only for a completed distance. A saved dimension copies those
points, the reading in mm, method, extension and section flags, provenance
and any available angle or triangle lengths. The viewer projects the
points on redraw. Labels that do not fit are omitted from the viewport.
The list and exports retain every saved reading.

The viewer keeps up to 100 rows per document generation and the last
50 annotation edits independently of part visibility history. Saving
creates a versioned local JSON file. Loading validates the complete batch,
including distances against endpoints and the same geometry fingerprint
as review packages, before appending. Imported annotations are recorded
snapshots from an editable file. They do not recreate kernel face handles
or invoke fresh geometry queries. Use trusted files and recheck important
values. Session replacement discards the old list. Opening an annotated
project initializes the new list with its validated snapshots.

### Local review handoff (S26.4)

The SDK exposes `packReview` and `openReview` for the version 1
`KerfMesh Review` JSON format. The 1 MiB companion contains a declared
source revision, ordered occurrence pair, comment, hidden IDs, optional
section, camera, limits, world-axis extent of A and surface gap with
contact status. It carries no triangle buffers or executable content.
The camera stores eye, orbit target and half-span in metres plus zoom.
The renderer derives clipping distances from the orbit distance and
adapts the orthographic frame to the current viewport.

Model identity uses Web Crypto SHA-256 over the concatenated digests of
ordered occurrence metadata and 1 MiB blocks of the world-space Float32
position stream. Metadata covers IDs, names, group paths and stream
lengths. This includes hidden parts. Appearance and session visibility
history do not identify a source revision. Different tessellation or
ordering can conservatively invalidate a package. The digest checks
compatibility only. The sender and the supplied limits remain unverified.

The host supplies the current revision and an abortable measurement
callback. Validate references and view fields, match the decoded model
and recheck extent, gap and status before applying a view. The 0.000001 mm
comparison allowance is for numeric repeatability. Mesh accuracy remains
unknown. A stale snapshot, cancellation or failed check prevents restore.
Visibility goes through the document history. Camera, section and comment
are transient viewer state. No project schema change or hosted service.

### Static inspection (S26.3)

The viewer supplies two visible occurrence IDs, a full world-axis extent
in mm and user limits. `checkStaticGap` copies the selected triangles into
a dedicated geometry worker. The static branch uses imported coordinates
without a joint or a pose transform. The worker stops on abort, completion,
failure or a 30 s timeout. Section planes affect the display only.
The renderer projects the closest points as the camera moves.

`reviewResult` compares unrounded mm values and reports margins smaller
than 0.0005 mm in magnitude as **At limit** to match three decimal places.
Contact and crossing are separate outcomes. Accuracy remains unknown for
display meshes, including tessellated B-Rep. These checks cannot certify
solid clearance. Changing inputs or document revision invalidates the
result. The local report distinguishes the optional source revision
from the session revision. Witness coordinates use metres. Review time
runs from panel creation through the successful check, including edits.

### File compatibility and import diagnostics (S26.1)

The framework-neutral SDK exposes a versioned guide derived from the mesh
registry and separate project, preview and external format descriptors.
The guide does not register new readers. The file picker asks planImport
for a route. Keep the existing project signature check before suffix
fallbacks to recover renamed downloads. Probe GLB magic, version and
length with a 12-byte read. Report the first simple STEP schema identifier
available in the first 8 KiB as a hint. Only confirmation starts the STEP
engine. Workers validate complete files and local companion references.

The Viewer retains only the latest import error text and name separately
from the active document. The report reads committed metadata, including
STEP preview omissions, without copying geometry or storing files remotely.
Native product version detection, external reference reconciliation and
conversion verification require a separate adapter and fixtures.

### Local mesh formats (IO-02)

The SDK exposes an immutable `meshFormats` registry. The Viewer, mesh
reader, worker and project validator resolve the filename suffix against
the same descriptors. GLB and glTF use metres. OBJ and STL require a source unit.
Hosts can create independent registries. The built-in worker dispatch
table is fixed at build time and checked against the extension union.

The OBJ reader processes local UTF-8 records in source order. It resolves
relative indices at each face and validates normal and texture indices.
It never loads companion URLs. Named group blocks sit under their object.
Only nonempty blocks receive sequential IDs, so reloading the same bytes
reproduces the visibility mapping. Positions use Float32 metres. Simple
polygons are projected onto their dominant plane and triangulated with
source winding preserved. A point farther from the plane than 0.00001
times the maximum distance from the first corner rejects the polygon.
Limits include 128 corners per face and a combined sum of squared face
corner counts of 16 million. Any failed candidate leaves the session intact.

### Wavefront companions (IO-06)

The OBJ worker treats an omitted companion argument as geometry-only
for compatibility with older hosts and projects. Passing an array,
including an empty one, enables local material resolution. The Viewer
keeps the selected scale through each retry. Missing MTL libraries
are reported before images. Project reopen supplies the original
companions or omits the argument for a geometry-only archive.

Resolve `mtllib` relative to the OBJ and `map_Kd` relative to the MTL.
Accept literal local filenames, normalize separators and validate the
path before matching a case-sensitive basename. Never fetch a URL.
Reject duplicate names, conflicting paths and unreferenced files.
At most 4,096 material definitions are accepted. Only maps used by
faces are decoded, within the same image limits as glTF.

Within each object or group block, batch faces by material in order
of first use. Repeated assignments reuse the same batch. Triangulation
copies the matching corner UV, flipping V for top-left image rows.
Interpret RGB `Kd` as an sRGB display tint. Use `d` when present,
otherwise one minus `Tr`. Texture alpha multiplies that opacity.
The inspector shows diffuse tint, opacity and decoded dimensions.
These appearance values do not change physical properties.

### Multipart glTF (IO-03)

The SDK accepts an optional companion list on mesh read and project
write. File reads run inside disposable workers. A missing resource
reports a list of names to the host. Viewer retains the pending selection
until cancellation or retry. Only a successful session replacement
commits the source and companion set. An incomplete project fails to open.

The glTF adapter resolves relative URIs against an explicit selection by
case-sensitive basename after percent decoding. Conflicting subpaths,
absolute and parent paths, remote links and unused inputs fail. Base64
data URIs need no companion. Image signatures are checked before decoding.
No texture URLs are fetched. At most 64 files supplement the root. Both buffers
and images have a 256-record limit. The default scene traverses up to
10,000 nodes and 64 levels. Each triangle primitive becomes one selectable
occurrence in traversal order. Nodes can reuse mesh data. World transforms
are applied in metres and negative determinants reverse winding. Output
is limited to 500 parts and one million expanded triangles.

### Viewport display modes (VIEW-01)

The renderer owns display state. `setDisplayMode` changes the current
viewport without editing the document, rebuilding the camera or replacing
pick targets. The Viewer exposes the same actions through its layout,
palette and shortcuts. A successful model replacement resets to Shaded.
A superseded request returns false.

The first edge or wire request starts a disposable worker. It processes
one position buffer at a time, matching exact Float32 endpoint pairs
within each part. Mark open edges, non-manifold edges and folds of 25°
or more. Ignore degenerate triangles. Cache one byte per triangle corner
on the staged geometry. Changing mode, replacing the model or disposing
the renderer cancels outstanding work. Completed flags are reusable
until geometry disposal. The worker never detaches source positions.

Both renderers convert barycentric coordinates to distances in pixels.
CPU rendering uses projected triangle altitudes. The WebGL 2 shader uses
screen derivatives on the original non-indexed triangle stream. The
shaded overlay suppresses smooth seams and respects material alpha and
section clipping. Wireframe discards triangle interiors and places
feature lines ahead of the lighter triangulation in the depth buffer.
Camera rays continue to test the original retained surfaces, including
texture cutouts. There are no synthetic line objects to intercept picks.
This display does not compute analytic silhouettes or hidden-line prints.

### Hidden-line drawing views (VIEW-02)

The first drawing request asks the edge worker for signed, normalized
16-bit neighbour normals on smooth seams. Each corner costs six extra bytes.
The renderer tests the neighbour against the current orthographic view to
restore silhouette edges without extracting the mesh again on orbit.
An existing feature flag buffer remains valid during an upgrade.

The solid pass uses monochrome faces, feature edges and section contours.
Masked fragments and zero coverage use the active material policy. Remaining
coverage occludes fully. Hidden lines visible adds a second pass after all
visible parts have written depth. Strictly deeper lines receive a 5 on,
4 off pattern along their dominant screen axis. Minimum blending in light
mode and maximum in dark mode keep solid strokes readable at crossings.

CPU drawing uses its shared Float32 depth buffer. WebGL draws to one
resizable color and depth target. Both check neighbouring depths for
silhouette gaps at subpixel bevels. Discontinuities over three projected
pixels contribute ink on the near side, with a correction for steep planes.
WebGL restores source materials and renderer state after each drawing.
Release the target, contour quad, drawing shaders and geometry attributes
when replacing a document or disposing the renderer. These screen-space
outlines can differ from analytic curves and are unsuitable for machining.

### Mesh section fill (VIEW-03)

Section coordinates use assembled world metres. The Viewer starts with
hatching. Existing SDK calls that omit the fill keep their open plane.
A new plane clips immediately and replaces the pending worker after
80 ms of slider inactivity. The worker receives one part at a time.
Flipping the plane or switching between filled styles reuses the cap.

A per-part grid of 1e-8 times the longest extent matches coincident
vertices. Each undirected edge must have two incident triangles. The
worker intersects triangles using a half-open plane rule, sorts projected
crossings in each strip and triangulates alternate spans. This even-odd
rule preserves nested holes and islands for non-intersecting shells.
It cannot certify manifold solids or resolve overlapping volumes.
Reject open seams, ambiguous strip crossings and odd crossing counts.
Skip parts above 1M triangles, 100k cut segments or 500k sweep visits.
Limit the whole cut to 100k output triangles. Worker failure keeps the
original clipping plane usable.

A disposable scene layer writes ordinary depth and draws diagonal strokes
in screen pixels with alternating direction per part. Wireframe, hidden
parts, non-opaque source materials and temporary poses suppress fills.
Rendering never adds these triangles to the document, pick targets, bounds,
reports or measurements. Moving the plane, opening the cut, replacing the
model or disposing the viewer terminates old jobs and releases geometry.
Native B-Rep section queries remain independent.

### Source appearance (IO-04)

The optional Part appearance holds a display name, sRGB base tint and
an optional RGBA8 map. This descriptor is independent of physical
material assignments. Local glTF and image-bearing GLB use the same
static scene decoder. Untextured GLB retains the existing loader and
reads the assigned material color. The adapter expands the specified
TEXCOORD channel in the same order as positions, reversing both when
a placement reflects the geometry. Inputs may use floats or normalized
unsigned bytes or shorts. Bake UV transforms before export.

The worker reads image dimensions before decoding referenced PNG and
JPEG maps via ImageBitmap and OffscreenCanvas. It closes each bitmap
after reading the pixels. Limits are 4096 per side, 64 decoded images
and 8,388,608 pixels total, also enforced across sampler variants.
Instances sharing an image and wrapping share a map even with different
tints. The worker transfers each backing buffer once. No pixels are
serialized into the project in addition to its original files.

Each staged scene owns a Three.js texture cache. WebGL uses sRGB data
textures with top-left coordinates, linear filtering and mipmaps. The
orthographic software renderer interpolates UVs in screen space and
uses nearest sampling with approximate color modulation. Both support
clamp, repeat and mirrored repeat. Neutral mode and selection temporarily
detach maps. A failed stage, scene replacement or disposal frees the
texture cache independently of which maps are currently displayed.

### Surface shading (IO-05)

The static reader and GLB adapter preserve alpha mode, cutoff, opacity,
metallic and roughness factors. Optional packed textures supply green
roughness and blue metalness. UV streams share memory when their glTF
channel matches. The worker decodes each image once and budgets each
combination of color space and wrapping separately. WebGL binds the
base map to UV0 as sRGB and the packed map to UV1 as linear data.
Imported surfaces use Three.js standard materials and a procedural
studio environment owned and released by the viewport.

Opaque parts ignore alpha. A mask writes depth only where factor times
texel alpha meets the cutoff. Blended parts depth-test against solid
geometry without writing depth. The software path sorts blended parts
by camera depth, draws back faces before front faces and composites
each shared triangle edge once. Its highlights are approximate.
Intersecting transparent parts can still show ordering artifacts.
Picks sample nearest alpha and can differ at filtered WebGL boundaries.
Neutral display and selection override appearance with opaque shading.
The panel reports source factors before texture modulation. Bounds,
measurement geometry and physical assignments remain unchanged.

### Native property queries

The STEP worker keeps placed leaf shapes and source faces in its private property index. Only tessellation and serializable reports cross the worker boundary. A caller passes a part borrowed from the active B-Rep session and an optional issued face reference. The session checks instance and revision ownership, cancellation and finite SI outputs. The reader caches part integrals for the model lifetime. Face area is evaluated on demand. Visibility changes, section planes and display deflection do not change the reported physical scope. The panel preserves any incomplete-preview notice in its export.

## Execution and deployment

Browser-local first, Node only for builds/tests. Target storage includes IndexedDB/OPFS and versioned ZIP projects. Consider OffscreenCanvas after profiling and cross-origin isolation for shared memory where required. Keep reactive UI state and allocations out of rendering loops. Render on demand. Parsing, geometry and simulation in workers; transferable buffers, cancellation and bounded memory. Measure frame time, startup, import, memory and mobile behavior on fixed fixtures. Keep standalone viewer working; future WASM assets may need normal static deployment with correct caching and cross-origin headers. Vercel configuration exists; automated deployment has not been confirmed. Optional Tauri and later Go gateway/Rust compute are separate adapters, not pilot requirements.

## Quality, IP and release

Use original implementation and permissibly licensed dependencies/fixtures. Record version, source, SPDX expression, notices and distribution obligations; evaluate OCCT wrapper and WASM redistribution separately. Public repository visibility is not an explicit source-code license. The owner must approve the project license and trademark review before publication claims. Do not relicense code or add proprietary translators without approval. Engineering/solver outputs need independent validation and stated limits.

Every story specifies contract, touched layers, invariants, acceptance tests and performance implications before coding. Keep SPEC.md and module guidance updated. Prefer ~300 source lines/file, ~40 lines/function, complexity <=10 and <=4 parameters; enforce progressively in CI with documented exceptions for existing debt. Preserve strict TypeScript, no untyped public escapes, composition over inheritance. Add unit/golden tests and browser compatibility checks. Review dependency licenses and security before introducing packages. No production release on unverified changes.

See ROADMAP.md and PROGRESS.md for stage status. Preserve E0–E20, E22–E25 from the original backlog including content library, AI command/schema API, spec-and-test pipeline and engineering metadata. E21 remains an extensibility test.

### Analytic STEP references

The worker calls BRepAdaptor_Surface on demand for a placed face. Properties
and ordered distance witnesses can include optional supporting geometry.
A plane supplies a point and normal, a cylinder an axis and radius, and a
sphere its center and radius. Vectors use world coordinates. Lengths use
metres. Null denotes an unsupported surface and an absent field allows older
adapters. No native handles cross the worker boundary.

The SDK validates coordinates, unit vectors and positive radii. The
framework-independent compareSurfaces function returns an unsigned angle
in radians and/or a reference spacing in metres. Axis spacing uses the
common normal or the parallel projection. The SDK withholds spacing for
nearly parallel skew axes with a cross product magnitude between 32 machine
epsilons and 1e-8, inclusive at the upper bound. These numerical thresholds
are separate from the finite face distance tolerance. Plane offsets require
parallel references. A reference comparison never replaces trimmed-face
witnesses. Measurement JSON includes comparison.angleRad, comparison.spacingM
and each feature's surface when available.

### STEP assembly mass

The SDK reads each placed part through the existing revision-checked B-Rep
session. The worker caches native whole-part integrations. One request runs at
a time, so cancellation stops new work and stale replies cannot replace a
newer scope. The mesher separately reports the number of omitted occurrences.
A whole-assembly result requires none omitted. The visible subset is restricted
to displayed instances outside the hidden set. Reduced triangulation alone
does not alter the native volume.

Each included occurrence contributes its volume times the entered density.
A running mass-weighted mean combines world centers without storing first
moments. Missing or invalid density blocks mass and center. A missing solid
also blocks volume. The report preserves SI values, scope, input paths,
occurrence IDs, preview warnings and physical assumptions.

### Physical model and application boundaries

The headless SDK entry point is `src/sdk/engineering.ts`. A BRepSession owns
one PhysicalModel per accepted import. A failed candidate leaves it intact.
The Viewer edits detached snapshots. Apply validates the complete patch,
checks its revision and updates materials by occurrence ID and gravity for
the entire model. A repeated product name or a different face pick cannot
alias another occurrence. Hosts must pair each snapshot with its own model.
Replacing the session clears assignments unless restored from an explicit project snapshot.
Visibility history, display materials and the source STEP remain independent.

The native adapter evaluates six axes through the placed centroid using
the cached volume integration. Multiplying mm⁵ by 10⁻¹⁵ yields m⁵. For two
orthogonal world axes the moment along the unit bisector minus half the
sum of their moments gives the signed matrix entry. Multiplication by
kg/m³ yields kg·m². The SDK checks the implied second moment matrix for
physical consistency. A missing or rejected tensor leaves mass available.
The assembly shifts each tensor to the mass center using
`I + m ((d·d) Id − d dᵀ)` before summation. An arbitrary shaft uses the
shifted tensor projected onto its unit direction. These are numerical
estimates. The integration tolerance for volume does not bound inertia error.

The total tensor describes a rigid grouping in the imported pose. Retain
each moving body's individual tensor for mechanisms. Weight is the magnitude
of the uniform gravitational force, independent of bearing reactions.
Gravity direction is user controlled. A center of mass still exists at zero
gravity. SI reports retain raw inputs, placement and force components.

### Prescribed joint motion

`src/lib/motion` exposes a renderer-independent study through
`src/sdk/engineering`. A joint frame identifies a placed occurrence, world
origin in metres and a unit direction. Axes come from the displayed bounds
or a picked STEP cylinder. `jointPoses` resolves an absolute rotation in
radians (±2π) or signed travel in metres (±0.1). A revolute driver may
drive an ordered tree of up to 12 followers on parallel axes. Each link
names an earlier occurrence as its input, gives a new occurrence and pivot,
and supplies positive integer ratio terms with an explicit reversal flag.
This ordering rejects cycles, multiple inputs to one part and disconnected
stages. Each angle is the signed parent angle times input divided by output.
Cumulative ratio magnitudes are bounded between 10⁻⁶ and 10⁶. These ranges bound the preview.
They do not describe physical stops.

The renderer applies rigid transforms to display meshes from the rest
pose on each frame. Leaving preview clears them. Measurements and material
properties always refer to the imported pose. Motion does not write into
the native shape, recalculate loading or modify visibility history.

### Surface clearance in Motion

The public headless entry exports `clearanceQuery` and `meshClearance`.
The browser adapter `checkClearance` submits snapshots to the existing geometry
worker. The host chooses linked pairs or a manual pair and transfers copies of
the selected position buffers only. The worker validates IDs and size, shares
the renderer's rest-to-world transform and keeps fixed parts in their imported
pose. There is no dependency on the application's UI state or CAD worker.

The finite triangle search uses bounding-box lower bounds. After finding
zero distance, overlapping bounds still need examination. A transverse
crossing requires each triangle to straddle the other's plane and their
intersection intervals to overlap inside both triangles. Boundary contact
and coplanar overlap are inconclusive. The 1 nm numerical floor is independent
of tessellation accuracy. The result carries occurrence IDs, two witnesses
in metres, distance, classification and mesh provenance. The renderer projects
the selected pair again after camera changes.

Changing scope, returning to the editor, leaving the app or disposing the
panel cancels the request. Worker errors and timeouts return no verdict.
No finding is cached in the document. Solid containment, penetration depth,
continuous contact and loads remain outside this query.

### Discrete interference checks (ASM-04)

The SDK exposes `scanClearance` for headless execution and
`checkMotionRange` for browsers. A discriminated `MotionRange` takes
radians or metres and an inclusive sample count. One worker receives
one snapshot of the selected buffers, checks the study and evaluates
each position from rest via the same mesh query as ASM-03. At most
61 positions and 1,000,000 triangle visits across input snapshots
are allowed. This bounds input size times poses, not triangle comparisons.
One 30-second deadline covers the browser job. Progress carries only
the count. Cancelling terminates the worker and discards partial work.

Results retain ordered poses and per-pair observations with independent
indices for minimum gap and first crossing. The viewer sorts pairs for
inspection and previews a sample through the existing renderer without
writing to the motion study. Returning to the editor restores the draft.
No scan results or preferences are stored in the project.

### First surface contact on a slide (ASM-05)

For a prismatic range, `scanClearance` adds an optional `PairScan.sweep`
to the existing worker response. It places the driver at the first
endpoint and uses the normalized world axis times signed travel.
The bounding trees reject node pairs whose boxes never overlap in time.
For each remaining triangle pair the worker clips the fraction [0,1]
against both face normals, edge cross products and in-plane edge normals
for coplanar motion. Axes remain fixed under translation. The earliest
overlap gives absolute travel in metres. Witnesses follow requested pair
order. At the start, overlap counts as immediate contact.

The numerical projection guard is 1e-12 m. A candidate needs witnesses
within 1e-9 m. Otherwise the result is uncertain, as it is for world
bounds whose min or max corner lies beyond 1,000 m from the origin.
These thresholds are independent of mesh accuracy. A stationary pair
retains its sampled status. Rotation reports a separate result. No archive or
worker ownership change. The browser deadline also covers the sweep.

### First surface contact on a rotation (ASM-07)

For a revolute range, `PairScan.rotation` reports the first mesh touch in
driver radians with ordered world-space witnesses, separation, a stationary
pair or uncertainty. The sampled minimum and first sampled crossing retain
their existing meanings. A one-radian driver pose gives each shaft's signed
rate including upstream links. Fixed occurrences have zero rate.

Split the range so no shaft in a pair turns more than 0.12 rad per interval.
Build bounding trees over each triangle's two endpoint placements. The
deviation of a point from its chord is bounded by r k² h² / 8 where r is
the maximum radius in metres, k is its angular rate per driver radian
and h is the driver interval in radians. Add both bounds and a 1e-11 m
numerical guard. Prune boxes or triangles only when the same projection
separates the endpoints in the same direction beyond this margin. The
linear interpolants then stay apart over the interval.

Bisect remaining candidates in traversal order. Refine to at most 1e-8 rad
of driver travel and 5e-10 m of combined point motion. Verify witnesses
within 1e-9 m, keeping the earliest result. Grazing contact can have larger
angular uncertainty. These are mesh estimates and numerical thresholds.
A contact at the start includes existing overlap.

Return unresolved when a witness cannot be verified, numerical bounds
are exceeded or the job exhausts its search budget. Limit each pair to
512 intervals and the whole rotation search to 1,000,000 triangle visits
across interval trees and 2,000,000 candidate tests. Reject sweep verdicts
for coordinates or pivots beyond 1,000 m or when maximum combined speed
times the largest absolute driver angle exceeds 1,000 m. The browser
worker retains its 30 s deadline and cancellation lifecycle. No project
fields are added. Automatic playback monitoring remains sampled.

### Simulation plan for hosted applications

| Owner | Data and behavior to add | Validation before use |
| --- | --- | --- |
| Document | Persistent definition IDs, occurrence transforms, revisioned material overrides and local attachment frames | Reopen, duplicate, reorient and invalidate obsolete topology references |
| Body adapter | Fixed, driven and dynamic modes, local center and tensor, initial pose, linear and angular velocities, collision shapes | Rotate tensors with R I Rᵀ, test energy and frame invariance, avoid double placement |
| Constraint service | Joint endpoints, free axes, limits, drives, springs, damping and transmission relations | Detect floating or overconstrained mechanisms, inconsistent cycles and singular poses |
| Study service | Gravity, time-varying forces and torques, bearing supports, load cycles, friction pairs, restitution and contact tolerances | Record units, provenance and missing inputs, check initial interference |
| Solver adapter | Cancellable worker, fixed steps, residual and energy checks, immutable versioned outputs | Compare analytical fixtures, refine time step, reject stale or divergent runs |
| Application | Domain parameters, presentation, inspection overlays, diagnostics and limits | Associate each result with specific occurrences, time, assumptions and uncertainty |

A gearbox app can begin with two fixed parallel shafts and an explicitly
engaged external pair. The SDK example uses a common positive axis. A
20-tooth driver turning +90° gives a 40-tooth follower −45°. The follower's
inertia contributes one quarter of its shaft moment at the input. This
kinematic relation assumes ideal engagement. It cannot establish that the
teeth fit or that a motor can drive the load.

A geometric check needs profiles, module, pressure and helix angles, center
distance, backlash, tolerances and a sweep through engagement. Dynamics
needs torque, resisting load, contacts, losses and bearing constraints.
Strength and life studies additionally need validated material properties
such as elastic modulus, Poisson ratio, yield and fatigue data, surface
condition, lubrication, temperature, duty cycle and an appropriate stress
model. Density or a material label alone cannot predict a fault. Report
missing evidence as unknown. A failure finding should identify the affected
pair, measured result, applicable limit, load case and confidence.

Keep common part properties in the inspector and optional calculations in
expandable sections. Specialized controls belong to the application that
owns the study. The platform can reuse the same document and solver
interfaces for other domains without requiring gear types in the kernel.


### Portable project format

Projects with committed annotations use manifest v4. The embedded
annotations object follows the standalone dimensions exchange schema.
The project reader bounds the envelope. The viewer validates the complete
list against the candidate geometry before committing the replacement.
The keyed document view uses this list as its initial history state.
No pending picks, proposals, undo stacks or session handles are serialized.
Projects without annotations continue to select versions 1–3 as below.

The framework-independent libraries have one-way dependencies. The
materials library owns validated assignment values and atomic edits. Physics
depends on materials and accepts structural solid metrics from any host.
It owns gravity, body and assembly calculations. The project codec depends
on those contracts and works without a DOM or a renderer. SDK integration
retains the previous public imports and adapts B-Rep queries to a study.
Browser worker and destination adapters handle cancellation and user file
access separately from the codec.

New projects use `.km`. Legacy `.kerfmesh` v1 projects remain readable.
The picker accepts all files. For other suffixes the Viewer reads at most
42 bytes to check for the initial ZIP header and project.json member name.
This selects the project confirmation path only. The worker still validates
the full archive and imported occurrences before replacing a document.

A `.km` file is a deterministic ZIP32 subset. The first stored member,
`project.json`, is UTF-8 metadata with format KerfMesh, version, sourceName,
scale to metres, ordered occurrenceIds, hidden IDs, assignment pairs keyed by
ID and gravityMps2 in world coordinates. Version 1 omits motion. Version 2
requires a validated `motion` study with its frame, kind, position and
optional single `link`. Version 3 requires a revolute study with an ordered
`links` array of two or more connections. Each carries an explicit `from`
occurrence ID. The reader rejects mismatched versions and mixed encodings.
The writer chooses the earliest matching format on every save. Removing
the study returns an unannotated project to version 1.
No playback state or derived poses are stored. A second member named `source.step`,
`source.stp`, `source.obj`, `source.gltf`, `source.glb` or `source.stl` carries the original bytes.
Only glTF can add a `companions` list of unique file names to the manifest.
Its order defines subsequent stored members `asset-0.bin`, `asset-1.bin`
and so on, including image bytes. User paths never become archive paths.
The 25 MiB source budget covers all members except the manifest. Existing
single-file layouts stay unchanged. Older builds reject glTF projects.
The writer uses fixed ASCII paths, method 0, 1980-01-01 timestamps and no
comments, extensions, descriptors or encryption. The reader reconstructs
the canonical headers and checks CRC-32, offsets and exact file length.
This catches accidental corruption. Only open trusted projects. General
ZIP tools may inspect the content, but repacking can break compatibility.

Only a bounded 1 MiB manifest and 25 MiB source are accepted. The worker
validates settings before parsing the embedded file through existing
importers. Restoration requires matching ordered occurrence IDs. The
candidate receives its assignments and initial hidden set before replacing
the active document. Reopening starts a fresh history. No solver results,
native handles, external file references or UI state are serialized. The
reader rejects unknown versions. Future versions need explicit
migration tests before accepting old identity and placement semantics.

### Hosted composition and trusted packages

The hosted build uses src/studio.ts as its composition root. Manifest
modules contain only metadata. A separate entry module is loaded when
the user launches a package. The host supplies a target, instance identity,
cancellation signal and granted SDK services. Only trusted bundled modules
may run in this shared JavaScript realm. The registry checks command scope
and revisions. Bindings own atomic mutations and undo. Browser-local usage
metadata is separate from design files. Legacy dist/index.html stays usable
from disk. Hosting and Vercel serve the split hosted directory.

### Interior preview v1 · E27, E28 and E34

The trusted Interior Designer package contributes a hybrid manifest, entry,
scene compiler, local definitions and takeoff adapter. It depends only on
public SDK modules and the selected UI and geometry libraries. The platform
owns scoped activation, inputs and catalog discovery. No mandatory server.
Journal edits clone and validate the proposed document before one revision
change. Undo and redo create new revisions. A .kmi file pins the schema,
document and occurrence IDs, sizes, position, finish, cost settings and
illustrative rates. Saved content excludes history, worker state and poses.

World Y points upward. X runs right and Z runs forward from the back wall.
The independent software rendering worker projects Three.js geometry into
a depth buffer and an occurrence buffer. Daylight shadows use a second
projection. Material grain and screen-space occlusion are visual effects.
Bound full redraws to 1.55 million pixels, lower resolution in motion and
keep only the latest queued redraw. Hide inactive workspaces and terminate
workers on release. The simulation worker loads only for a study. Rapier
derives inertia from a uniformly dense box. One motor drives a Y hinge or
Z slide for 1.6 s at 120 Hz. Contact and fit estimates use different models.
Decorative geometry, hinge hardware and structural strength are excluded.

The estimate groups compatible quantities before waste and purchase rounding.
Rates and subtotals use integer paise. Allocate rounded costs by cumulative
net share. A missing SKU prevents a complete total. Room finish assumptions
include all four walls less two openings, even in the cutaway. Cabinet area
and edge allowances approximate panel fabrication. A sheet option rounds
area to 2.44 by 1.22 m multiples without checking cutting feasibility.

### v85 · Bounded engineering adapters

Assembly Lab and Climate Lab reuse the Study host for fields, commands, recovery, projects and exports. Their manifests load with the registry. Calculation code loads with the selected add-in. The assembly adapter resolves local frames through the mechanism service, then evaluates orthogonal box pairs and delegates the service path to the routing adapter. Linked part identity includes its provider and revision. The step comparison pairs explicit paths and aliases. The host can provide a licensed conversion adapter with a file-specific approval. No conversion provider is registered.

Beam statics, normal modes and transient bending remain separate from collision and rigid-body simulation. The beam worker owns time integration and revision checks. Environmental models expose explicit boundaries and sensitivity ranges. The [validation scripts](scripts/validate85.py) are optional development tools. They are absent from both shipped distributions.
