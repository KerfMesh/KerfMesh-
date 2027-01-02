The viewer consumes createViewer(canvas, pick) and Document commands. Geometry exists in metres. Part IDs are unique within a document. A new load replaces history only on success. Visibility commands never mutate mesh buffers. Renderer owns GPU resources. Each E5 Importer maps bytes to a Part array in a disposable worker. Files stay local. GLB supports self-contained geometry, embedded base color textures and imported motion.

The optional orientation callback emits projected cube faces. The renderer uses WebGL 2 when available and a Canvas 2D software depth buffer otherwise. Both paths use the same orthographic camera, orbit controls, ray picking and scene geometry. The software rendering path assumes unindexed triangle meshes with optional base color textures and caps the render target at approximately 1.5 million pixels.

Measurement anchors store world positions in metres. The renderer reports normalized viewport coordinates and an optional Euclidean distance in millimetres. The first surviving ray intersection supplies the surface hit. Vertex mode chooses the closest corner of that triangle on the retained side. A cut uses the assembled world bounds of the whole file and clips rendering and picking without altering geometry. GLB group paths use session-local identifiers independent of display names.

Measurement owns one worker per active feature request. It exposes minimum-distance endpoints, optional angle and projected outline through Reading. See geometry/SPEC.md for patch tolerances and clipping semantics.

Renderer.measureMethod switches a completed pair between minimum, toA, toB and common. Reading includes projected markers, optional guides, signed deltaMM in world axes, original feature information in SI units, and extension or unavailable state. The renderer caches endpoints for camera and method changes. A new pair starts in minimum mode.

The supported entry point remains src/sdk/index.ts. The type-only contracts.ts surface has no renderer, worker or framework dependencies. ViewerServices<Target, Source> supplies the renderer factory, file reader and fresh sample factory to the browser app. Readings retain existing SI feature data and explicit millimetre fields. three-viewer.ts and mesh-reader.ts are browser implementation details. Switching applications retains the renderer and does not reparse the file. Closing its host must dispose the renderer and abort outstanding reads.

## Drawing export

The [shared drawing writer](drawing-output.ts) serializes millimetre linework, annotations and exact circles for Sketch and Duct Planner. Coordinates in the drawing scene are screen-oriented with Y down. DXF writes Y up relative to sheet height and declares millimetres. The [Sketch checks](../../tests/workshop85.test.ts) and [Duct checks](../../tests/duct96.test.ts) cover the shared formats. The writer does not validate manufacturing readiness.

## Shared tracked surfaces

The [tracker](tracking.ts) accepts an optional layer factory. Without a layer, Interior retains its point measurement workflow. With one, every valid tracked pose supplies all current views to the renderer, independent of the stable-hit interval. Tracking loss clears the transparent framebuffer, stops drawing and invalidates pending hits. A missing surface hit alone allows fixed geometry to remain visible. The reference space is session-local. Reset or interruption ends the workflow. The consumer owns transient geometry and releases it when the workspace hides.

The [spatial renderer](spatial.ts) draws metre-based triangles with per-vertex normals, a depth buffer and per-view viewport and view/projection matrices. The non-AR orbit preview can use the Viewer's software rasterizer. Both modules load on demand. See [WebXR hit results](https://www.w3.org/TR/webxr-hit-test-1/#xr-hit-test-result-interface), [viewport handling](https://developer.mozilla.org/en-US/docs/Web/API/XRWebGLLayer/getViewport) and [viewer pose](https://developer.mozilla.org/en-US/docs/Web/API/XRFrame/getViewerPose). The [synthetic session test](../../tests/duct95.test.ts) does not measure physical drift or occlusion.

## DOC-01 · Mesh document session

A session owns a single document and one bounded visibility timeline. The viewer and the Visibility dialog share a versioned snapshot. Batch changes validate all part IDs, commit once and support one-step undo. Restore uses a retained step ID and preserves redo until the next edit. Unknown IDs, stale snapshots, empty moves and no-op edits leave history untouched. Keep the current state and at most 50 transitions. No geometry copies in visibility history.

Loading uses a cancellable job scoped to the initiating snapshot. A newer load, an edit, cancellation or disposal invalidates the job. Validate and prepare the candidate before publishing it. Successful replacement starts a new generation at revision zero, even when a file reuses part IDs. Observers see one event per committed change. The application owns and disposes its session. Budget is 25 KiB additional standalone HTML, no dependencies and no per-frame work. Persistence, shared drawing geometry and exact CAD remain future work.

## E6 · B-Rep adapter boundary

Count triangles before allocating display buffers. Try three bounded detail levels and retry up to 64 missing faces per level. Native face identities and coordinates stay independent of display detail. Missing faces never receive triangles. A nonempty partial preview must report omissions. An empty or over-budget result must fail without replacing the previous document.

The optional STEP service opens a worker per candidate. Allow 25 MiB input, 1,000,000 display triangles, 10,000 faces, 90 seconds per open and 15 seconds per query. WASM linear memory starts at 32 MiB and may grow to 512 MiB per worker. Release the virtual input after reading. End a trapped worker and reject outstanding queries. Preserve the current model if a replacement fails. Abort stops a pending import. Clearing a query discards late results while preserving the model. Worker failure or timeout ends the kernel session and requires reopening. Project ordered kernel witnesses on demand. The CAD tool and mesh worker do not share picks.

Provide a standalone, framework-independent entry point for a future worker adapter. A model owns one immutable revision of assembled geometry in metres and its native resources. Resolve each display triangle to a face within its part instance. Reject malformed maps, foreign picks, stale results and invalid distances. Preserve ordered witness points, kernel identity and numerical tolerance. Replacement and disposal invalidate requests and release handles once. Use an analytic test double for these checks. The default offline reader accepts meshes. The hosted preview can opt in to the separate STEP worker.

Mark mesh readings and exported measurements as approximate, including after method and display unit changes. Never infer kernel tolerance from displayed decimals. Verify in Chromium on both renderers. No new runtime dependency or work in the frame loop. Limit growth of the standalone Viewer to 10 KiB. Native edge picking and modelling remain separate work.

## E6 · STEP occurrence inspection

For Part 21 assembly files, match product labels and occurrence paths to placed native faces in the worker. Publish one selectable part per leaf only when the assembly covers the translated faces exactly once. Otherwise preserve all geometry with generic solid labels and a separate part for remaining faces. Verify nesting, repeated products, overlapping names, placement, search, isolate/undo, measurements across parts and invalidation when hidden. Preserve the 25 MiB, 10k face and 1M display triangle budgets across the whole import. Bound the tree to 32 levels and 1,000 occurrences, add at most 10 KiB to standalone HTML and keep the engine opt-in. No new dependencies. Colors, mates and persistent product identifiers remain outside this preview.

## ENG-01 · STEP properties

A current part and optional session-owned face resolve to a cancellable worker request. Report native surface and face areas in m², volume in m³ and uniform-density center of mass in world metres. Restrict volume and center to one closed, validated solid. Reject foreign picks, stale generations, invalid numbers and late results. Keep native handles in the model worker. Do not integrate display triangles or run calculations while rendering. Test cylinders, open geometry, placed copies, cancellation, display units and mobile layout. Compute optional uniform mass in kilograms from a verified volume in m³ and a finite positive density in kg/m³. Budget 15 seconds per request and 15 KiB added entry HTML. No additional dependencies.

## IO-02 / E5 · Local Wavefront OBJ

Expose immutable mesh format discovery without loading parsers. Resolve
the same format in the Viewer, file reader, worker and project validator.
Import indexed UTF-8 polygon meshes offline. Support positive and relative
indices, named objects and groups, texture and normal references and
planar concave faces. Geometry only, with an explicit warning about
materials. Never resolve companion paths. Reject invalid or unsupported
geometry atomically with line numbers. Select source units explicitly
and preserve them, original bytes and ordered part IDs through .km.
Test a 100 mm fixture within 0.001 mm, winding, bounds, bad indices,
cancel and replacement failure. Retain the 25 MiB and 1M triangle limits,
500 parts and worker teardown. No new dependency. Budget 24 KiB over
1,143,593 bytes. No STEP behavior or project schema changes.

## IO-03 / E5 · Local multipart glTF

Read static glTF 2.0 triangle scenes with external or embedded buffers
in the cancellable mesh worker. Preserve named hierarchy, repeated
placements, metre scale and indexed geometry. Resolve only explicitly
selected local files. Report missing names and reject ambiguous paths,
extra files, malformed ranges, unsupported geometry and oversized sets.
Keep source and companions byte-for-byte in a portable .km. Retain PNG
and JPEG payloads for portability. IO-04 adds base color display. Keep the
25 MiB combined budget, 500 parts and one million triangles. Target at
most 32 KiB additional standalone HTML over 1,158,967 bytes. No dependency
changes. Verify multiple buffers, independent placements, recovery,
archive corruption, bounds and existing GLB/OBJ behavior.

## Imported motion

Read self-contained GLB or local companion glTF 2.0 in the same mesh worker.
Retain the scene hierarchy, world transforms at rest, indexed position deltas
and source clips on the first part. Transfer the typed buffers once. Reject
unknown targets, ambiguous or unsupported channels, out-of-scene nodes,
non-finite keys, non-invertible rest poses and invalid time sequences.
Enforce 32 clips, 4,096 channels, 1.5 million combined time and value
components, 128 position targets per primitive, 2 million source target vectors
and 12 million expanded corner-target pairs per file. The normal mesh
and byte limits also apply. No skinning, sparse accessors, scripts, linked
GLB files or required extensions.

Load playback through `loadClipPlayer()` from the SDK. Supply imported parts
and their animation to `createClipPlayer`, then load the returned parts in
a dedicated renderer. `sample(index, seconds)` returns a borrowed frame
for `presentClip`. Sampling reuses scratch space. Evaluate parent transforms
first, apply morph changes relative to their rest weights and regenerate
triangle shading from positions. Support STEP, LINEAR with quaternion
slerp, and CUBICSPLINE with time-scaled tangents and normalized rotations.
Playback does not modify inspection positions, picks or saved dimensions.
See the [decoder checks](../../tests/clip-import.test.ts) and
[player checks](../../tests/clip-player.test.ts).

## IO-04 / E5, E3 · Source appearance

Render glTF base colors and PNG/JPEG base color maps from local data.
Keep inspection geometry and selection independent of display mode.
Validate UV and sampler inputs, bound image dimensions before decoding
in a worker, share repeated textures and release GPU resources on close.
Support neutral shading on demand and a CPU fallback. Test color space,
mirrored instances, normalized UVs, texture sampling, disposal and project
reopen. Budget 32 KiB over 1,175,149 standalone bytes. Preserve the
25 MiB source cap. No new dependencies. Full PBR and transparency are
outside this opaque inspection pass.

## IO-05 / E3, E5 · Surface response and transparency

Read OPAQUE, MASK and BLEND, cutoff, base alpha, metallic and roughness
from glTF and GLB. Support packed G/B maps and independently indexed UV
sets within existing texture and triangle budgets. Preserve measurement
geometry. Skip invisible fragments on viewport picks. Keep a neutral
inspection mode. Validate range errors, depth and ordering, map channels,
selection, project reopen and resource disposal. Target 40 KiB additional
standalone HTML over 1,183,750 bytes. No new dependencies. The fallback
estimates highlights. Refraction and exact intersecting layers are out of scope.

## IO-06 / E5 · Local Wavefront materials

Read local mtllib and usemtl assignments with RGB Kd, d or Tr opacity and
PNG/JPEG map_Kd textures. Track OBJ corner UVs through triangulation.
Preserve the geometry-only path for earlier projects. Exercise missing
libraries and images, ambiguous paths, units, palette switching, project
round trips and cancellation. Use existing worker, texture and archive
limits. Target 24 KiB over 1,192,213 standalone bytes. No dependencies,
network requests, shader scripts, bump maps or specular maps.

## VIEW-01 / E3 · Display modes

Expose shaded, shaded with edges and wireframe through the renderer.
Classify open and sharp mesh edges lazily in a cancellable worker.
Suppress coplanar diagonals in the shaded overlay and show the triangle
network in wireframe. Preserve source alpha tests, visibility, cuts,
camera, measurement geometry and face IDs. Support CPU and WebGL.
Test seams, scale, winding, clipping, selection, replacement and UI.
Target 20 KiB over 1,199,530 standalone bytes. No new dependencies.
Hidden-line drawings and exact B-Rep outlines are separate work.

## VIEW-02 / E3 · Hidden lines

Provide monochrome mesh drawing views with solid visible features and
optional dashed occluded features. Retain smooth silhouettes, cut contours,
source cutouts, selection, camera and picking. Reuse part geometry and
cache extra adjacency only on demand. Test depth order and clipping on CPU,
shader passes and cleanup on WebGL. Target 24 KiB over 1,208,929 standalone
bytes. Exact B-Rep curves and drawing export remain separate.

## VIEW-03 · Mesh section caps

Intersect the assembled mesh in metres with the current axis plane.
Fill only closed cuts, preserving through holes. Leave open or ambiguous
parts uncapped with feedback. Keep cap resources out of the document,
picking, mass, bounds and measurements. Cancel stale work and release
temporary geometry. Verify dimensions, nesting, degeneracies, cancellation
and rendering. Target 20 KiB over 1,217,013 standalone bytes.

## E26 / S26.1 · Import diagnostics

Expose a versioned, headless format guide and selection plan. Distinguish
local meshes, trusted projects, opt-in STEP preview, external conversion
and unsupported inputs. Keep archive signature recovery, unit prompts,
companion repair and worker validation. No remote upload or converter.
Test limits, compound suffixes, mixed selections, preservation of the
current document and failure recovery. Budget 20 KiB over 1,225,531 bytes.

## E26 / S26.2 · Large assembly baseline

Benchmark the actual glTF decoder, mesh staging, visible bounds and CPU
rasterizer for a 500-occurrence fixture at 100k and 1M triangles. Check
graceful rejection at 10M without raising importer limits. Measure full
and zoomed frames at the same camera poses. Preserve exact world extents,
face indices, visibility, picks and rendered pixels. Keep timing samples
bounded and local. No idle render loop or automatic stress test. Target
lower median bounds and zoom times at 1M, with no new dependency and at
most 14 KiB over 1,242,896 standalone bytes. GPU timing, progressive
loading, shared GPU instances and physical-device qualification stay open.

## E26 / S26.2 · Repeated glTF components

On the 500-spacer assembly, target one shaded WebGL draw for all 500
visible copies, two with an independent selection and zero with all hidden.
Keep world-space Float32 positions, IDs, triangle order, measurements and
visibility unchanged. Validate translations in the import worker against
each occurrence with a 1 µm ceiling. Use the original meshes for cuts,
other display modes and incompatible instances. No new format, persistent
field, motion feature or dependency. Budget 12 KiB over 1,248,136 bytes.
Test selection, hide, restore, precision rejection, disposal and CPU parity.

## E26 / S26.2 · Progressive previews and navigation detail

For glTF and GLB, stream bounded world boxes and actual counts from
the worker before final validation. Keep preview data separate from the
session. Cancel, failed import and supersession must preserve the old
revision. For large shaded CPU assemblies, use a reduced triangle stream
for small repeated parts only during camera movement. Keep original
geometry for picks, selected parts, inspection, cuts, zoomed views and
settled frames. Target fewer than 200k triangles while navigating the
1M spacer example at 640 × 480, identical settled pixels and 44 mm picks.
No new dependency, file limit change, STEP or motion work. Limit extra
proxy storage to 2 MiB and bundle growth to 16 KiB over 1,254,733 bytes.

## E26 / S26.3 · Static inspection review

Check two distinct visible occurrences at rest without any joint setup.
Use full world-space triangles in a cancellable worker. Preserve the
100,000 triangle pair limit, 30 second timeout and mesh provenance for
every source including STEP display meshes. Compare a world-axis extent
against a nominal ± tolerance, and closest surface gap against a minimum,
all in mm. Report contact and crossing separately. Do not infer containment
or certify fit. On the original roller conveyor, verify Z length 200 mm
within 0.001 mm and surface gap 8 mm within 0.001 mm. Keep section cuts
visual, isolation undoable and reject stale results after revision changes.
Budget 18 KiB over 1,262,817 bytes. No new dependency or motion feature.

## E26 / S26.4 · Local review handoff

Exchange one view and commented inspection per companion file. Require
the same declared source revision and decoded occurrence geometry.
Reject stale anchors, invalid camera or cut, oversized packages and
changed dimensions before restoring anything. Recompute both readings.
Keep the project format unchanged. Limit each package and geometry hash
block to 1 MiB. Allow 12 KiB over v42 (1,276,321 bytes). No new dependency,
remote storage, account or public sharing link.

## MEAS-02 · Saved distance annotations

Store up to 100 completed mesh or B-Rep distances as editable snapshots
with world witnesses, part IDs, method, units, optional symmetric limits
and provenance. Support local undo, redo and atomic import against matching
geometry. Limit JSON input and output to 1 MiB. Generate spreadsheet-safe
CSV and rerender labels with camera changes. Budget 18 KiB over v43
(1,284,181 bytes). Keep project archives and motion unchanged.

## MEAS-02 · Persistent triangles and angles

Retain the foot, world base and facet flag of a perpendicular triangle.
Support a separate smaller unsigned angle annotation with explicit degree
limits and source directions. Validate lengths, directions and units.
Read v1 dimensions without synthesizing missing geometry. Write v2 and
keep the existing size and count limits. Budget 14 KiB over v44
(1,302,099 bytes). No new dependency or change to motion.

## MEAS-02 · Single feature annotations

After a supported single pick, expose choices with world endpoints,
occurrence ID, value and quantity. Save only a current choice. Preserve
the mesh or kernel source, cancel stale CAD responses and never publish
whole part area as face area. Keep pair measurements available. Check
JSON v1 through v3, separate CSV area columns and atomic rejection of
invalid values, mixed units and mismatched witness points.

## MEAS-02 · Explicit mesh revision review

Compute a reference only for an unsectioned mesh feature within the
100,000 triangle and 2,048 outline segment budgets. Bound file review
to the existing 100 rows and 1 MiB. Group compatible requests by part,
transfer one stream per distinct occurrence in the current query, terminate the worker
on cancellation and set a 30 second review timeout. Reject invalid links.
Use changed file rows for comparison only. Retain the strict restore API.
Test changed sizes, distorted rims, missing parts, changes in topology,
old versions and cancellation.

## MEAS-02 · Linked mesh pairs

Store two ordered references together or leave the pair as a snapshot.
Require JSON v5 for linked pairs. Reject invalid anchors, mismatched
angular types, stale occurrences and incompatible connectivity. Preserve
the chosen projection, limits, visibility and notes across compatible
edits. Exercise angle, extension, projection failure and cancellation.
Reuse the existing worker and bound each query to two occurrence copies.

## MEAS-02 · Manual mesh reference repair

Accept a current reading from the active model and a validated linked mesh
dimension. Reject missing links, cuts, native readings, mismatched quantities,
ordered snaps, methods and angular references. Preserve the recorded row,
limits, notes and visibility. Verify both single and paired repairs remain
remeasurable after exchange. Never infer identity across a remesh.

## MEAS-02 · Native reference repair

Resolve current session face handles again on review. Reject stale, copied,
duplicate, sectioned, mesh or incompatible picks and invalid kernel results.
Test changed diameter, area, radius, gap and analytic angle, changed kernel,
preserved limits, solver tolerance, cancellation and JSON round trips.
No CAD row may be matched automatically using part names or face numbers.

## MEAS-02 · STEP revision proposals and comparison CSV

Require a unique named path, bounded normalized face extents, current
native properties and the original support type. Test translation, changed
sizes, reordered occurrences and faces, ambiguity, cancellation and v6
validation. Report every result, including unavailable ones, in canonical
units with a signed difference. Protect spreadsheet text. Check v4 project
envelopes and reject mismatched geometry before document replacement.

## Local STEP references and engineering inspection

Validate rigid placements before creating local bounds. Keep v6 world
references readable. Round-trip v7 hints and reject mismatched wire
counts, changes to the number of edge uses, missing frames and malformed
packets. Test a moved and rotated occurrence and a changed cutout.

Return sorted principal moments, suppress nonunique axes and check a
rotated tensor. Parts CSV keeps one row per occurrence and retains preview
warnings. Protect spreadsheet text and leave unavailable quantities blank.
Test revision deltas and margin units separately for distances, angles
and areas. A solver proximity warning applies only to native gaps.

## Public SDK v1 and review boundary

The [typed entry](public-v1.ts) defines the supported import surface. See [standalone templates](../../examples/sdk-v1/README.md) for the browser formats, grants, document versions and optional proposal adapter. The [packaged compatibility test](../../scripts/sdk-smoke.mjs) runs on every build and checks the browser and module exports, denied capabilities, unsupported versions, migration, isolation and disposal. For each deployment open Apps → SDK examples and load the hybrid file. Confirm the SDK version, load the v1 drawing, then preview a change. Approval must advance the document revision and Undo must restore the original width.

The host creates a new review session per caller and binding. Only permitted document fields on the host allowlist enter its snapshot. The snapshot describes the versioned command tuples using JSON Schema 2020-12. Inputs additionally checks values, typed units, dependencies and expanded changes against the live document. Adapters receive a copy of the snapshot and an abort signal. They cannot apply edits. An approved transaction still goes through the original binding. [Review tests](../../tests/agent84.test.ts) cover revocation, atomic rejection, stale revisions, rate limits, replay and human approval. E22 remains responsible for hosted identity and execution.

## Assembly motion · optional v118 SDK entry

Use [assembly-motion](assembly-motion.ts) from a lazy entry. Call motionParts(file, signal) to collect world-space analytic faces and verified mass properties in the existing CAD worker. The optional third argument to openStep requests these additional values. Ordinary viewer imports do not pay for shape integrations. Native handles are released before the motion worker starts. In a browser, solveMotion(parts, candidateIndex, signal, onReview) returns an interpolable Sweep or rejects. Cancel to terminate the worker. The synchronous inferMotion and sweep calls are for offline tests and worker hosts.

Geometry matching uses SI axes, bounding projections of trimmed cylindrical faces and socket centres. The axis-distance tolerance is 0.05 mm. A matching pair indicates a candidate. A pattern of multiple distinct axes suggests a rigid union. Each solved pose is reconstructed from the imported assembly. Closed loops use circular projection or a line and sphere intersection. Sweeps sample every half degree or one hundredth of the nominal slide interval. Samples with closure above the 1 µm threshold or abrupt orientation changes bound the playable interval. Display uses interpolated rigid transforms. There is no continuous collision or travel certification.

For the surviving coordinate q, sum each moving body's centroidal translation and rotated inertia contributions to obtain effective inertia I(q). Apply world loads by virtual work, including the torque from each force offset. Integrate I(q) q″ = drive + generalized forces + gravity − damping q′ − ½ I′(q) q′² using RK4 at 240 Hz. A uniform assumed density multiplies the individual B-Rep volume properties. This is a reduced-coordinate model. It does not report bearing reactions, strength or flight safety. See [Motion Lab](../addins/motion/SPEC.md).

## Viewer drive integration · v119

Use BRepSession.motionParts to request analytical surfaces and mass properties for the retained STEP occurrences only when motion is requested. The existing worker keeps the topology. The host joins results by occurrence identity without another file translation. A separate cancellable worker infers and samples the linkage. Numeric indices retain Motion Lab's explicit single-pair studies. An automatic request accepts a coupled loop with the requested driver, or the first supported loop when unspecified. The mechanism must close continuously in the sampled interval.

The Viewer keeps one solved path per model, guarded by the part array, driver and physics revision. Gravity and assigned densities are sampled when opening the panel. Inertia and gravitational work use individual density ratios relative to 2,700 kg/m³. Unassigned materials have ratio one. The default motor torque equals the initial effective inertia times 1.5 rad/s². The viscous coefficient gives a nominal one-second time constant for constant inertia. These are illustrative parameters.

The shared sampler interpolates absolute quaternions and translations. The renderer indexes meshes on demand and projects one drive guide. Physics advances at 240 Hz of simulated time, with at most 60 steps per displayed update after a stall. The CPU and WebGL renderers use separate pacing. Profile solve, stepping and drawing separately. Never infer physical frame rate from compute time alone.

Acceptance includes [coupled transforms, common pivots, signed loads, coast, damping and project recovery](../../tests/viewer-motion.test.ts). Only constraint residuals at solver samples are checked. Interpolation, geometry inference and material inputs introduce additional uncertainty. Off-axis placement and unsupported mechanisms have no automatic load prediction.

## Three-actuator swashplate · v120

Only grouped inclined rings with a spherical centre and three distinct rod, cylinder and trunnion chains on a common support qualify. Check for concentric rod ends, sliding axes, intersecting pins and mounting bores. Order by the world mounting points rounded to micrometres. Each stroke is a change from the imported eye-to-foot distance in metres. The ±0.005 m input bound is exploratory. It does not establish safe travel.

Solve the three distance constraints locally on SO(3) about the fixed centre. Each Jacobian row is the cross product of the rotated eye radius with the unit leg direction. Reject ill-conditioned, oversized or non-converging corrections. Resolve the two lower hinge angles and axial extension independently. Hold those placements for a shaft turn. Transform the upper ring axis and scissor target before solving each pitch link. Report preview-only yoke and insert alignments. [Spatial tests](../../tests/actuators.test.ts) check the recovered orientation against a known transform.

An adjustable worker retains the inferred mechanism and mass properties, discarding its copied triangle buffers. Give each study its own abort signal and abort on disposal. adjustMotion(signal, strokes) reuses the session or returns undefined if a new solveMotion call is needed. Only one solve runs at a time. Changing setpoints computes a replacement path off the UI thread. Require a continuous full turn before swapping tables. Preserve the last accepted solution on failure. Keep the current shaft phase, speed and motor command across swaps. This instantaneous change does not integrate actuator work, hydraulic transients or reaction loads.

## Flow-limited actuator travel · v121

This extends the v120 three-leg mechanism. A single signal owns a retained study. Supply the last accepted strokes as the final argument to adjustMotion or solveMotion for a new command. Initial and restored studies continue to use a single stationary setting. The worker samples 48 equally spaced shaft angles at nine travel fractions, checks closure and rejects abrupt branch changes. Each accepted endpoint still has a full 721-pose sweep. Failure leaves the active path in place.

For independent cylinder supplies the minimum command duration is 1.875 times the largest absolute length change times the common effective piston area divided by the per-cylinder volume flow limit, with consistent units. A quintic profile reaches that peak slope and has zero velocity and acceleration at both ends. Commands take at least 0.75 s for visibility. Commands over 30 s are rejected. The 200 mm² area and 1 mL/s flow are illustrative. Motion is prescribed even if the real equipment could not deliver the indicated load.

The worker uses virtual work in the four independent coordinates consisting of shaft angle and three lengths. For each body, translation of the centre of mass contributes mass times a dot product. Rotation contributes the contraction of the virtual rotation derivative and the material rotation acceleration with the central second moment tr(I)/2 Id − I. This includes the lower bodies during travel. The response table stores projections of shaft acceleration, path acceleration, both squared rates, the mixed rate and three gravity components. Interpolate these coefficients periodically in shaft angle and linearly in stroke fraction. Solve the shaft equation, then evaluate the three required axial forces at that acceleration. With the shaft paused, its angular velocity and acceleration are zero. Pressure difference equals force divided by effective area. A positive value commands extension. There is no pressure saturation, line compliance, fluid inertia, leakage, valve or stall model.

Only the reduced geometric frames and offsets cross the worker boundary for live solving. The shared travel sampler computes an exact constrained pose from the current three lengths and shaft angle. It never blends rigid transforms across stroke settings. Both displays use the same pitch angles. The travel clock updates at up to about 31 Hz and caps long frames at 100 ms. The shaft integrator samples the current travel state at each update. Elapsed wall time and simulated time can differ on a slow device. The transition table adds 110,592 bytes and a stationary table adds 12,288 bytes. The previous path remains in memory through travel and is released when the endpoint is installed.

Motion Lab uses the shared [drive balance](../lib/physics/mechanism.ts) and RK4 step. Bearing friction holds a stationary shaft when the absolute net torque is at or below its limit. Sliding friction opposes rotation at the same magnitude. At a velocity reversal, the step locates rest by bisection, checks contact on the incoming leg and tests for breakaway again. Aggregate drag is kω|ω|. Both coefficients default to zero.

The [STEP audit](linkage/audit.ts) checks the inferred occurrence order, moving path and reference before each sweep. Candidate joints connect occurrences in both directions. Only a connected path within the moving set can transmit drive. Unrelated occurrences are reported and held. A detected rotor with an unmatched grip on the driven hub blocks the sweep. Within a proposed rigid rotor group, component boxes must touch within 0.05 mm per axis along a path. The box check can rule out a clear gap. Overlap and matching bores alone cannot establish a sound joint. Recompute the assembly after changing geometry.

The torque of an offset external force during travel uses interpolation between the two endpoint studies. Omit leg reactions under a nonzero external force. Contact, individual bearing reactions, aerodynamic lift and hardware calibration remain open.

[Analytic tests](../../tests/travel.test.ts) compare a translating and rotating rigid body with a sinusoidal lift against independent force and torque equations, check flow limits and signs, and reject an impossible intermediate setting.

## Contact and rotor loads · v122

Use the on-demand [assembly motion API](assembly-motion.ts). Examples are exploratory and keep imported geometry unchanged. Earlier v121 exclusions are superseded within the following limits.

### Dynamic contact

Call buildContact with the current Sweep, STEP parts, a moving occurrence, another occurrence or a world-fixed sphere, restitution in [0, 1], and an abort signal. testStop places a sphere on a selected occurrence's sampled centre-of-mass path. The dedicated worker loads Rapier on request, builds two convex colliders or a hull and ball, measures signed gaps using placed transforms and releases the world. It copies only the selected meshes and pose tracks. One gap per sample costs 5,768 bytes for 721 rotary poses. The worker terminates on completion, cancellation or a 30 s timeout.

Attach the returned map to Load.contact. advance checks every traversed gap interval, including a wrapped or reversed path. Piecewise linear interpolation gives the first entry coordinate. At impact the one independent velocity becomes −e times the incoming velocity. The normal impulse magnitude in N·s is generalized inertia times the absolute velocity change divided by the absolute gap derivative. Squared incoming speed is interpolated over the substep displacement. Contact ends that substep at the boundary. Rebound starts on the next step. Zero restitution pauses the drive and allows reversal. This is a normal impulse, without sustained support force, friction or deformation.

Build a fresh map after any path change. Active maps and cylinder travel are mutually exclusive. Manual position inspection can scrub into interference and restarting there fails closed. One selected convex pair cannot establish whole-assembly clearance. Cavities may be filled, and contacts wholly between samples may be missed. Nominal rotary spacing is 0.5°, linear spacing is one hundredth of study travel.

### Actuator pressure

Circuit.pressureBar is a common differential limit in bar. Zero keeps v121 behavior. For a positive limit, supply a drive context and a lock callback that solves a new fixed path from the last accepted lengths. Both directions use the same effective area. Each flow-controlled update checks the three absolute demands every 1/240 simulated second or less, holding the most recent shaft state over the display interval. An overload stops the coordinated stroke at the previous accepted pose. The alarm names the limiting leg and reports required and available bar. A locked shaft still requires holding pressure. A separate mechanical lock is assumed when holding demand exceeds the limit. Unknown reactions under point loads block limited travel. This cutoff does not solve valves, fluid compressibility, leakage or pressure transients.

### Blade elements

Configure bladeModel once per blade setup and supply Load.blades. Each recognized grip carries one virtual constant-chord blade with collective pitch plus its solved local change. Eight midpoint strips use tangential speed |ω|r and axial speed λ|ω|R. Incidence is pitch minus inflow angle. Lift coefficient is 2πα clipped to ±1.2. Drag coefficient is 0.012 plus CL² divided by π times 0.8 times span-to-chord ratio. Both use local dynamic pressure and strip area. Project lift and drag onto the shaft and tangent, integrating the latter with its radius. Signed torque feeds the drive acceleration and thereby the inertial part of cylinder reactions. Axial thrust acts through the fixed head and is reported separately. No blade pitch moment, added blade inertia, wake feedback or structural bending is included.

For fixed inflow ratio each strip is piecewise quadratic in pitch between lift caps. Cache the summed coefficients and scale by speed squared during integration. The traveling rotor uses a worker pitch table at the existing angular and stroke nodes, adding 6,912 bytes for four grips over nine stroke stations. Reverse motion assumes mirrored blade sections. These illustrative coefficients require actual blade and flow data for calibration. Capped lift is a warning, not a post-stall model.

[Contact and rotor tests](../../tests/contact-rotor.test.ts) cover impulse, reversal, two moving hulls, a fixed sphere, analytical strip integrals and direct quadrature. See [NASA drag equations](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-coefficient/) and [Aircraft Engine Design lecture material on propellers](https://mae-nas.eng.usu.edu/MAE_6530_Web/subpages/Fundamentals%20of%20Aircraft%20and%20Rocket%20Propulsion.pdf#page=305) for background.

## Project recovery and navigation · v123

The suite installs one navigation guard per add-in instance that registers a dirty callback. It evaluates the current callback only at browser navigation, including hidden instances. Disposal aborts that listener. A failed dirty check errs toward warning. Browsers may suppress warnings, especially on mobile or without user interaction. This does not protect against process termination. Recovery remains optional and hosted save permissions are unchanged.

An automatic save first checks the previous generation, destination and file type. Identical text retains its generation without a storage write. Unconditional replacement still rotates the generation. This best-effort check cannot serialize simultaneous writes across tabs. The recovery panel loads when Workspace tools and recovery opens. The compressed static Interior dependency graph, including shared startup JavaScript, has a 76 KiB build limit alongside the existing 30 KiB entry limit.

The isolated [device test](../../tools/device/projects.js) uses generated projects, an independent temporary key per run and a fresh recovery reader. Verify exact saved bytes, re-encoded documents and recalculated reports. Exclude project data from the report. Check cleanup on success, abort and write failure. A forced process exit can leave generated fixture data behind. Reported heap samples are optional and cannot establish retained memory. A same-session check does not establish cold restart reliability. See [the pilot criteria](../../MATURITY.md).

## Opaque software rendering · v124

The [CPU pass](opaque.ts) handles non-indexed, packed Float32 positions with affine model-view transforms and plain opaque shading. Check integer column and row coverage before computing depth. Evaluate the face normal and light only after a passing sample. Preserve projection order, winding, two-sided lighting, the previous depth test and triangle order. No extra vertex stream or approximate navigation mesh is created. Textures, physical surfaces, section planes, caps, transparent passes, wireframe and drawing strokes use the general path. Motion Lab computes vertex normals only on WebGL because the software renderer uses face normals from the transformed coordinates.

[Frame tests](../../tests/opaque124.test.ts) compare the renderer to the general path with an all-inclusive plane. Test subpixel geometry, reversal, clipping, overlap and degenerate triangles. For historical timing use a clean v123 worktree sharing node_modules and run `node --import tsx scripts/bench-opaque.mjs ../base124`. The camera orbits a generated glTF on a 480 × 360 software target. After six warm-up frames the comparison alternates order and checks every byte on every frame, outside timing. It excludes import, presentation, GPU work and browser scheduling.

[Device checks](../../tools/device/run.js) measures a separate optional memory trial on one renderer. Use a fresh worker and fresh 100k assembly for each of eleven loads. Release the scene in a finally block before waiting for the next callback or timeout. Preserve only numeric samples. Compare reported geometry and texture counts before and after each measured cycle, excluding the warm-up. The JS heap delta spans the end of warm-up through the final release. Garbage collection and browser reporting can hide retained objects. Aborted or failed runs must dispose the renderer and never count as complete.

## Cross-tab recovery · v125

The [workspace watcher](../workspace/recovery-watch.ts) listens for matching local storage changes, a storage clear, page restoration and foreground visibility. It checks the generation currently on disk, including inactive sessions, because events can arrive late. Unrelated keys skip disk reads. Verification neither encodes current designs nor writes storage. Disposal removes the listeners. No polling or render-loop work.

A lost or unreadable target pauses automatic updates. A failed hosted session check also pauses writes. Returning online does not restart them automatically. Apps → Device recovery shows the last update from this workspace and these actions.

- Retry the previous slot after resolving storage or sign-in problems. The saved generation must still match.
- Save a separate copy to start a new slot with the current committed project. Only a successful write changes the target. If the eight slots are full, the previous target remains available for retry.
- Download the current project to keep edits independently of the stored copy. Hosted retry, creation and download use the existing save authorization.
- Stop updates to detach from the slot. This leaves stored data untouched.

The [tests](../../tests/recovery125.test.ts) exercise missed events, generation changes, failed writes and reopening. The [restart rehearsal](../../scripts/restart-check.mjs) runs with Node 24 using temporary file-backed Web Storage. It interrupts a writer after both planners acknowledge their changes. A fresh reader checks document bytes, IDs and recalculated results for each pair. Each trial uses separate storage and generated designs. Run with `node scripts/restart-check.mjs`.

Browser storage has no atomic cross-tab compare-and-swap. The generation guard detects observed changes and cannot exclude simultaneous writes between validation and storage. Keep a download for important projects. Test real session interruption, background suspension, eviction and offline behavior independently.

## Wheel drive and constraints

The source SDK exposes [mechanism.ts](mechanism.ts). Use `auditDrive` for
directed reachability. Use `compileDrive` to reduce a single-input tree
of fixed, ratio, slide, crank-pin and captive cam constraints to one coordinate.
Provide a rotational inertia in kg·m² or a translating mass in kg for each
moving element. The shaft needs positive inertia. Unreachable elements are
reported at assembly time, held at their declared rest position and excluded
from reflected loads. A second driver or competing parents are unsupported.
The existing spatial STEP solver supplies its own closure and mass data.

- `sample(q)` evaluates the transmission at input angle q in radians.
  `reflect(q,loads)` sums inertia times squared local derivatives and positive
  resistance times their absolute values. Translation uses metres.
- `sweep(from,to)` checks travel and supplied signed surface gaps, then bisects
  the first sampled penetration to its clear side. The caller bounds the
  sweep and sampling interval. Shorter contacts may be missed. The pen uses
  an inelastic stop. Motion Lab also has a separate Rapier contact map with
  impact, restitution and release.
- `driveBalance` resolves torque, gravity, changing inertia and dry friction.
  `stepCoordinate` integrates a supplied acceleration law. `motorArc` uses
  work and kinetic energy to find elapsed time through an angular interval,
  subject to a speed governor. If the motor cannot cross the interval it
  stalls at the last accepted position, within one angular increment.

[Analytic and fault checks](../../tests/wheel-drive.test.ts) cover signed ratios,
power balance, surface contact, parked islands and a locked wheel. Run
`node --import tsx tests/rotor-step.mjs <dist>` with the pinned external
OCCT distribution to check the complete Kestrel example.

## Filament and stitch study

Load the source SDK with `await loadStitchStudy()`. The solvers have no renderer
dependency. `createFilament(initialPathM, settings)` advances by
`step(freeM, lockedM, dtS, gripLegs)` and returns immutable samples. Each
sample conserves relaxed length plus elastic extension across the two paths,
the take-up and any slack. Locked length cannot decrease. Thread slides over a
massless guide at the capstan limit. A fixed-radius reel with reflected
inertia, viscous damping and one-way brake is integrated implicitly.
The take-up stores two lengths per unit of pulley travel. A slip or empty flag
requires the caller to stop or change constraints. `fabricProbe()` estimates
normal load, dissipated work and local indentation for one prescribed tip.
Neither solver assumes the topology of a stitch.

`createPressTest(mode, overrides)` is the guided two-needle example. A step
advances the same thread inventory through a finite 12-pair swatch. Use
`sim.state`, `sim.settings` and `sim.step()`. A terminal sample is stable. The
default speed ceiling is one turn per 1.2 s. The solver attempts 360 angular
increments per turn. Read `state.drive.dt` for actual elapsed seconds in a
step, `state.drive.angleRad` for the wheel and `state.drive.disconnected`
for parked branches. Reducing torque can slow or stall the wheel. Only the
wheel receives driving work. The reel turns under thread tension.

The spindle carries a crank of radius 4.4 mm and a 13.4 mm connecting rod,
plus two coaxial face cams. Their profiles encode the proposed stroke
schedule. The roller and rocker geometry projects that lift onto a vertical
crosshead. The pin in its horizontal slot drives an inclined needle. The
model treats auxiliary cams for the keeper, jaws and feet as ideal constraints.
Their detailed transmission hardware and backlash remain open. The drive
reflects moving mass, guide resistance, fabric forces and positive yarn work.
Contact force and yarn load are explicit, lagged by one angular increment.
Peak torque is sensitive to angular resolution and unmeasured cam details.
The initial clamp anchors the tail one pitch behind A. A carries the same
thread through its captive eye on every stroke. B closes around a bight,
the fork enters and spreads, and B releases it. A reload counts after that
transfer. A stitch counts after a full 4.2 mm feed with the tips clear.
Failure of the foot can therefore leave one more reload than completed stitch.
A fixed 64 mm internal route connects the exit to the reel in addition to
the variable spring reserve. Unused thread on the reel excludes the preload.

| Quantity | Estimate used by the revised example |
| --- | --- |
| Cloth | 0.585 mm, local stiffness 3700 N/m, damping 3 N·s/m, puncture 1.25 N per needle, drag 0.19 N |
| Fabric support | Local patch 0.12 g, spring 850 N/m, damping 8 N·s/m, stops at ±0.8 mm |
| Loop sliding | 0.04 g effective mass, 0.045 N threshold, 3.3 N·s/m damping, 9 N·s/m in the sticky trial |
| Thread | 0.182 mm, equivalent axial stiffness 500 N/m, break 3 N, guide friction 0.12 at 1.57 rad |
| Reel | 1 m available, 7 mm radius, inertia 1.5 × 10⁻⁷ kg·m², brake 1.4 mN·m, viscous drag 0.30 N·s/m |
| Take-up | 14 mm pulley stroke, 0.07 N preload, 8 N/m referred to stored length |
| Pickup | 0.17 mm half-width, 0.22 mm blade relief per side with raised seats, 0.035 mm linings at 52 N/mm, friction 0.35 |
| Keeper | 0.85 N assumed capacity, minimum 0.025 N tension during transfer, maximum 0.25 mm slack at transfer and 0.6 mm on return |
| Feed | 3 N clamp, friction 0.4, 0.30 N resistance and 12 g moving load |
| Drive | 18 N through 4 mm at 64% efficiency gives a 46.08 mJ work budget |
| Wheel | 1.25 × 10⁻⁶ kg·m², 45 mN·m peak torque limit, 0.18 mN·m bearing resistance |
| Fold | 2 × 10⁻⁹ N·m² bending rigidity, 0.091 mm bend radius, 0.60 mm wedge, 0.90 N spreader limit |

The [implicit Euler step](../lib/physics/response.ts) models a damped
translator with inelastic stops. Needle drag bends the local patch down on
entry and lifts it on withdrawal. Near the surface the tip segment is split
into steps of at most 1/4800 s, capped at 128 subdivisions per step. The
force drops to shaft drag after rupture. This one-way support response moves the
thread guides and affects pickup clearance. It does not feed back into
the puncture law. After the fork clears at 60.1% of the stroke and the jaw
opens at 79%, twice the previous step's thread tension minus drag drives
separate one-way slides for seating (2.4 mm) and release (1.96 mm).
The previous loop must seat by 65.8% and the new loop must reach the
keeper by 86.5%. These distances, thresholds and timing are estimates.
The sliding coordinate interpolates guide shapes. The contact tests use
the solver path before display smoothing.

The jaw can capture only after both punctures and a finite strand crossing.
The magnitude of the sum of both tangent tension vectors is checked against
two pad friction limits. Slip stops the stroke. A pinned sine mode estimates
the free loop opening from bending energy and tension. A tapered guide must
enter it and supply the calculated spreading force. The keeper retains a
conservative two-tension bound. Feed demand includes inertia, swatch resistance and
the upper bound of three loaded legs. Positive thread work, penetration,
withdrawal, added bend energy, bearing and feed drag consume the stroke budget.
The motor and output work estimates are compared against the same available
energy. Verify losses and torque with instruments before sizing a drive. The
`original` preset applies the measured unpadded seat to the same guided model.
Lack of a friction pinch does not exclude trapping at the narrow nose.

`createStitchScene(parts, data)` is specific to the bundled GLB. Sample into
a separate clip surface. The pose buffer and all generated geometry are reused.
The study uses rest meshes, constrained poses and generated hardware. The
original keyframes are unused and the imported document remains unchanged.
Blade relief, hole shapes, cam laws and guide paths are assumed. This model
does not solve free thread entanglement or fabric tearing.
The jaw and keeper checks cover selected surfaces at sampled times. They
do not establish full assembly clearance, pad pressure, seam locking or
wear. Measure tip forces, pull-out load, spool drag and foot traction on
coupons, record capture from below and test for unravelling after tie-off
before evaluating a prototype.
