Viewer mounts one Renderer. Selection is shared by the tree and canvas. Open is local and explicit about STL and OBJ units. Dimensions are world-axis extents in millimetres, never nominal CAD measurements. Theme is a local preference. Viewer owns a DocumentSession, which tracks Assembly visibility history.

The orientation cube projects visible faces from the camera rotation. The Views menu provides all axis directions and the isometric preset. Fit preserves the current orbit angle. Search filters the list only. Desktop properties show the selection or visible assembly triangle count and axis bounds. The compact layout prioritizes bounds. Failed imports retain the current document.

The inspection controls can coexist. Opening either resets explosion to zero. The SVG markers follow the orbiting camera. A third point begins a new pair. The displayed distance describes mesh geometry and defaults to two decimal places in millimetres. Section controls move one axis plane at a time, with an optional side reversal. A changed plane invalidates the reading. Changing only the fill retains it. Search temporarily reveals matching branches without changing stored fold state.

The type selector applies to the next pick. With one pick present it preserves that feature so an edge and a face can be combined. Part mode also accepts visible parts from Structure. Clear, Cancel and closing the tool discard pending work.

After the second pick, the reference controls switch the displayed dimension. The ⊥ to A action projects B onto A. Show extension warnings and missing projections explicitly. Details controls display units and precision and exports a single local JSON record. Display conversion leaves measurement data unchanged.

Perpendicular readings render a solid normal, short-dashed offset and long-dashed diagonal. Show the three distances in the panel and label the sides when space permits. Avoid spurious right angles for collapsed or edge-on triangles. Screen positions stay out of the JSON export.

The reading identifies mesh estimates with a visible label. Changing camera, method, precision or units preserves the measurement source. Save JSON retains the SDK provenance and expresses unknown mesh tolerance as null. Only a kernel-backed reading may display B-Rep.

In the secure served Viewer, STEP requires explicit confirmation. Open the cylinder example or choose a local file. Start in CAD face mode and measure two distinct bounded faces. Changing to a section clears CAD picks and returns to mesh mode. Cancel, hide, replace and close must suppress stale results. The file-based offline Viewer keeps STL, OBJ, glTF and GLB support.

Display a persistent warning for incomplete or reduced-detail previews. Include the warning in JSON, retain it through failed imports and clear it on successful replacement with a complete model.

STEP leaf instances use the existing Structure tree and visibility history. Selecting a leaf inspects its bounds and triangle count. With Measure off, viewport selection and tree selection use the same ID. Hiding either witness clears a CAD reading. JSON includes the part and face reference of each ordered B-Rep witness. These IDs are valid only in that loaded model.

CAD properties is available on STEP models from the toolbar, command palette and Shift+G. Preserve active picks and distinguish target face area from full occurrence surface area. Resolve named and repeated occurrences by identity. Show world-space center of mass for uniform density. Withhold solid values when validation fails. Use mm or inches, and export unrounded SI data with the path, kernel, face and preview warning. Close and target changes cancel pending panel requests. Accept a positive optional density in kg/m³ per target. Show estimated mass only for a valid solid. Reset the density on target change, keep it independent of display units and export mass in kg.

Viewer obtains services from the browser composition root. A registered application bar permits foreground changes only while the header is interactive. Escape affects the foreground app exclusively. The Viewer remains mounted when the drawing is visible. Returning reveals the same camera, document, undo history and measurement state.

The Viewer registers inspection actions, camera presets, visibility operations, visibility history and a structure toggle with its local command scope. The camera selector and orientation cube target the same presets. Toolbar slots consume live command metadata. A pending import or unit prompt blocks the palette and application shortcuts. Escape dismisses the command dialog before it can change an inspection tool.

The footer revision control, Shift+V and the command palette open the same modal visibility draft. Filter by group or part, toggle individual parts or change all matches. The visible count previews changes. Apply commits one edit. Reset or dismissal leaves the document untouched. A pending draft blocks history jumps until applied or reset. Restoring a state retains later entries until the next edit. A conflicting revision requires reopening. Success resets history on replacement. Cancellation and invalid input preserve the old model and revision.

## Viewer layout

A fixed toolbar and Structure panel compete with the camera for space on narrow screens. Add a Viewer-only layout command and a reusable keyboard and pointer separator. Accept when users can change the panel edge, resize it within bounds, hide and reorder viewport controls, cancel a draft and restore defaults. Remember preferences locally across reloads with separate sizes and edges for side and stacked layouts. Commands must remain available through the palette and shortcuts. Preserve the renderer, document, picks, history and 2D workspace. Exclude floating windows and third-party panel registration. Cover corrupt preferences, resizing, mobile and desktop interactions and keep standalone HTML growth under 15 KiB over 973,716 bytes.

## ENG-02 · Analytic STEP inspection

For a picked STEP face, report native plane, cylinder or sphere geometry in CAD properties. Retain the distance and witnesses on the bounded faces when comparing their infinite axes or supporting planes. Show unsigned angles, identify the reference type and keep units, precision and SI export consistent. Never infer an analytic type from display triangles. Unsupported surfaces retain existing measurements. Check the two-cylinder sample (10 and 14 mm diameters, 37 mm axis spacing, 25 mm minimum), transformed instances, mixed and degenerate cases, stale results and mobile usability. Exclude fitted splines, oriented dihedral angles and modeling. No new dependency or import-time face scan. Limit standalone growth to 15 KiB over 988,038 bytes.

## Studio workspace

Make the engineering model the focal point on desktop and phones. Retain neutral themes, a shared application shell and all existing command and inspection behavior. Provide direct per-part visibility through the session history, a toggleable reference grid, camera-relative axes, zoom and an isometric return. Improve the built-in sample's framing and metal finish without changing the geometry, imported model scaling or distance coordinates. Keep the CPU fallback, demand rendering, keyboard and touch access. Verify light and dark layouts, narrow viewports, 2D and measurement regressions. No runtime asset downloads or new dependencies. Budget 28 KiB of additional standalone HTML over 993,893 bytes.

## ENG-03 · STEP assembly mass

Extend the single-solid workflow to repeated placed parts. Open from CAD properties or Shift+B. Support all or visible parts, a named material and positive kg/m³ density per occurrence, a bulk assignment, a cancellable draft and SI JSON export. Retain committed assignments only for the loaded document. Preserve the original face picks and visibility history. Use the SDK to sum native volumes and mass-weight world centers. Show no partial total when an included occurrence is unverified, lacks density or was omitted. Keep display units separate. No material database, inference from filenames, overlap subtraction, inertia or multi-solid leaf integration. Test translated copies, distinct densities, incomplete inputs, cancellation, scope and display conversion. No new dependencies. Budget 18 KiB of standalone HTML over 1,012,774 bytes.

## ENG-04 · Physical properties for internal parts

Allow direct inspection of every STEP leaf, including repeated occurrences in nested assemblies. Share per-occurrence name and density and a world gravity vector across part and assembly views for the active model. Separate draft, apply and discard. Prioritize mass, weight, center and size, then disclose inertia and environment on demand. Keep both SI exports consistent. Derive the centroidal tensor from native solid integrals, combine placed tensors with parallel-axis shifts, and expose arbitrary shaft inertia in the framework-neutral SDK. Missing data must never imply a massless body. Test analytic solids, translations, repeated names, invalid inputs, omitted parts, session lifecycle and phone/desktop interactions. Exclude motion solving and fault prediction. No new dependencies, no additional import scan. Standalone HTML growth budget 22 KiB over 1,027,475 bytes.

## DOC-01 · Portable projects and reusable engineering libraries

Save an imported STEP, OBJ, STL, glTF or GLB and the bundled STEP example as one
versioned .km project. Embed the unchanged model bytes, original
filename and scale, ordered occurrence IDs, hidden IDs, applied materials
and gravity. Reopen through the existing importers and validate the whole
candidate before replacing the document. Recompute engineering outputs.
Keep JSON reports as optional exports. Provide Save As, a named download
fallback and a file share option where supported. Keep materials and physics
as independently importable source libraries free of Viewer, SDK and kernel
dependencies. No new dependency. Test malformed files, missing or repeated
IDs, interrupted jobs, destination cancellation, phone layouts and a real
STEP round trip. Exclude mesh editing, saved undo stacks, drawing documents
and automatic recovery. Limit additional standalone HTML to 25 KiB over
1,037,342 bytes. Keep the existing 25 MiB source limit.

## DOC-01 · Project filename compatibility

Use .km for Save As, downloads and sharing. Keep the v1 archive unchanged
and accept existing .kerfmesh projects. Let mobile file providers show all
files. When a name is missing or changed, inspect at most the first 42
bytes to identify a possible project before confirmation. Keep full worker
validation and transactional import. Test legacy, mixed-case, renamed and
damaged files and a real download round trip. No new dependencies. Limit
additional HTML to 5 KiB over 1,053,099 bytes.

## ASM-01 · Joint motion preview

Preview one visible occurrence against a fixed world with a revolute or
prismatic constraint. Use a world axis at the displayed bounds center or
an explicit cylinder axis from STEP properties. Allow a second visible
occurrence to turn on a parallel axis with a signed ratio. Support numeric
and slider input, playback, reset, apply and discard. Keep imported poses
and CAD measurements authoritative. Apply retains the study and restores
the rest pose. Version 2 .km files store a study and version 1 remains the
default without one. Test axis placement, linked travel, invalid frames,
persistence, moving pixels and restored geometry on desktop and phone.
No contact solver, collision diagnosis, torque, automatic gear recognition
or new dependency. Limit standalone growth to 22 KiB over 1,053,932 bytes.

## ASM-02 · Connected rotational drives

Extend ASM-01 to an ordered tree of up to 12 parallel followers. Allow
each new stage to use the driver or an earlier follower. Validate unique
occurrences, connected inputs and bounded cumulative ratios in the SDK.
Keep the v1 and v2 encodings for existing setups and write v3 for trees.
Support editing, live angles, playback, cancel and save/reopen. Include
a phone-friendly 20/40/24 gear example at ?demo=gears with a 90° driver,
−45° intermediate and +75° output. Check the numbers, pixels, malformed
graphs and project round trips. No new dependencies or contact simulation.
Limit standalone growth to 48 KiB over 1,072,654 bytes including the demo.

## ASM-03 · Clearance at the current pose

Pause Motion and inspect linked pairs or two chosen visible occurrences.
Use a cancellable geometry worker and the same absolute transforms as the
viewport. Measure the minimum triangle surface gap in SI and separate strict
crossings from zero-gap contacts. Let users select a result to locate its
witness in the orbiting view. Check the report at several poses in the
20/40/24 example, known gaps, contact, containment, hidden parts, malformed
geometry, cancellation and return to editing. Preserve source arrays,
native measurement and project formats. Mesh estimates only. No swept,
solid containment, force or manufacturing verdict. Budget 32 KiB over
1,107,488 bytes and 100,000 input triangles per check. No new dependencies.

## ASM-04 · Motion range

Keep the current-pose workflow as the default. Offer a range check on
linked or chosen pairs. Show signed steps, endpoints, sample count, progress
and cancellation. Reject invalid input before launching. Sort crossings by
first observed sample, then other pairs by smallest observed gap. Highlight
the first crossing, or minimum when none crosses. The scrubber must move
the actual parts and markers without editing the underlying study. Changing
inputs, pairs or mode must discard stale findings. Restore the edited pose
on return. Exercise rotation, slide, keyboard inspection, narrow layouts,
WebGL and CPU fallback. Limit standalone growth to 24 KiB over 1,121,131
bytes. No new dependencies, persistence changes or continuous solver.

## ASM-05 · First surface contact along a slide (E8 / S8.5)

For a prismatic Motion range, use scanClearance in the existing worker
to search the full translation for first mesh contact. Keep sampled results
separate. A plane travelling from −10 to +10 mm past a foil spanning ±1 mm
must locate first contact at −1 mm within 1e-6 mm even with two clear
samples. Reverse travel must find +1 mm. Support pair reversal, coplanar
motion, stationary pairs and jumping to the witness then back to samples.
Preserve the draft, archive, rotation behavior, cancellation, 30 s deadline
and triangle limits. Limit added standalone size to 16 KiB. No new dependency,
solid containment, penetration depth or continuous rotation.

## ASM-06 · Collision detection switch (E8 / S8.5)

Start each motion editor with automatic checks off. With two or more
visible parts, enable pose checks after edits and periodic mesh samples
during playback. Use the existing worker, one request at a time. Compare
moving occurrences with each other and fixed parts, within SDK limits.
A 90° gear train at 20/40/24 should report a gap, and changing the last
output term to 25 should mark a crossing. Off cancels checks, removes
markers and restores the draft during detailed inspection. Test keyboard
and touch controls, supersession, playback and cancellation mid-scan.
No change to saved studies, solver or playback speed. Budget 8 KiB over
1,136,200 bytes. No continuous rotation or solid containment claim.

## ASM-07 · First contact along a rotation (E8 / S8.5)

Extend scanClearance in the geometry worker with a separate rotational
sweep result. Find the earliest mesh contact in traversal order, including
reverse travel, linked shafts and touches between clear samples. A radial
triangle rotating from 0 to 180° past a vertical stop at x=0 must find 90°
within 0.00001°. Preserve discrete crossings and samples. Preview the
witness at its driver angle and return to the previous sample. Unresolved
intervals cannot be labelled clear. Keep the 30 s worker deadline, existing
cancellation and project versions. Limit standalone growth to 16 KiB over
1,139,675 bytes. No continuous playback, solid containment or load solver.

## IO-02 · OBJ inspection

Choose mm, cm, m or in after reviewing the source name and the geometry-only
option. Cancel preserves the previous model and visibility. From the Drive
assembly, Commands → Try bench vise uses the same unit picker. At mm, expect
14 parts, 968 triangles and a 100 mm Base plate width. A project restores the
original source scale and hidden IDs without prompting for units again.

## IO-03 · Multipart glTF

Open a single root with any number of its companions in any order.
List missing names and let the user add files in stages or cancel.
From the Drive assembly try the conveyor command. The sample starts
with the root and offers both missing buffers. Expect 19 selectable
parts, a 480 mm rail, 1,272 triangles and a save summary listing two
companion files. Reopening the .km restores visibility with no prompt
for missing names.

## Imported animation preview

Load the animation tools only for a mesh carrying a source clip. Open paused
in a dedicated viewport with the current hidden parts and source appearance.
Offer Play, Pause, Loop, Restart, steps of 1/30 s, a time slider in seconds
and Next clip for multiple clips. The registered playhead is a tool input.
Only explicit seeks enter tool history. Use Full model or Detail, orbit
and zoom. Stop on a hidden page. On close or replacement cancel staging,
stop playback and dispose the preview. Resume inspection at the rest pose.
No joint inference or physical simulation is involved.

The hosted `?demo=stitching-pen` route uses the same cancellable import with
one fixed local asset. It opens the Drive study. Append `&study=clip` to see
the original animation in Detail with Loop on. The clip is labeled separately.
Play automatically on visible pages unless reduced motion is requested.
Run `python tests/stitching_pen.py` against a completed hosted build.

Run `python tests/clip_browser.py` after a standalone build, with Playwright
and Chromium available. Set `CHROMIUM` to override the executable. It generates
two clips locally, checks geometry changes in both renderer paths, restores
the preview and replaces it with a static file.

## IO-04 · Source colors

Show Source colors in the viewport and command palette for imported
appearances. Toggle neutral shading without changing bounds, visibility,
history or measurements. Select a part to read its material name and
texture indicator. The selection highlight temporarily overrides the
material. Reopening uses the original appearance. The conveyor has
an Ocean blue frame and nine rollers sharing the Banded steel texture.

## IO-05 · Source factors

Choose Try guarded conveyor from the sample or open `?demo=materials`.
Expect 26 parts and 1,356 triangles. Select Guard window and expand
Clear blue to inspect the source factors. Expect 22% opacity and 15%
roughness. Select Roller 5 to inspect 85% metallic and 23% roughness.
Neutral shading and the selection highlight remain opaque. Clear the
selection and enable Source colors to inspect translucent parts.

## IO-06 · OBJ materials

Select a single OBJ and its local MTL and diffuse images in any order.
Preserve units through partial retries. Cancel leaves the current session
intact. Geometry only discards all companions. The textured bench vise
uses two companions. Select Fixed insert and expand Grip stripes for
a 32 × 32 px map. Select Base plate for Blue enamel and a 100 mm width.
Save and reopen to restore the same colors, scale and visibility.

## VIEW-01 · Display mode control

Start in Shaded. Switch to Shaded with edges or Wireframe via the
toolbar, Commands or Shift+E and Shift+W. Shift+D restores Shaded.
The toolbar item is movable and optional. Its compact cube opens the
same native selector. Keep selection, visible sets, measurements,
section position and history unchanged. A later mode request supersedes
pending work. A successful file replacement starts in Shaded.

## VIEW-02 · Hidden-line controls

Expose Hidden lines removed (Shift+R) and Hidden lines visible (Shift+T)
in Display mode and Commands. Keep selection, section and the current
revision when switching. The assembly demo accepts ?display=hlr and
?display=hlv. A newly loaded document still defaults to Shaded.

## VIEW-03 · Section fill

Offer Open, Solid, Hatch and Cross-hatch. Default to Hatch. Keep the
position readout in millimetres, Flip and keyboard access. Show a status
for pending, incomplete, open, skipped and capped parts. Let users inspect
through a fill without snapping to synthetic geometry. Show why wireframe
hides the fill. The assembly demo supports ?section=cross.

## E26 · Formats and import report

Keep Open file as a direct picker. Provide the searchable guide from
Formats and Commands. Let users compare the last failed import with the
current document. Keep the existing unit choice, STEP and project consent
and missing companion recovery. Report the selected source, counts,
units policy and available STEP warnings. Test a native assembly suffix,
mixed file types, the unchanged revision after failure and guide dismissal.

## E26 · Assembly performance report

Offer 500-part glTF examples at 100k and 1M triangles from the built-in
sample. Use the existing companion import path. Show local draw times,
backend, sample count and model vertex storage for the current document.
Refresh when the user reopens the report. Keep WebGL submission distinct
from GPU execution and exclude idle time. Expose the report in Commands
and Formats. No background stress tests or automatic uploads.

## E26 · Repeated parts in the performance report

Show the number of matched occurrences including hidden ones. On WebGL
show the visible instanced count, active batches and last shaded draw
calls. On CPU explain the individual draw path. Verify selection, isolate,
undo and section fallback without modifying occurrence IDs or measurements.

## E26 · Assembly loading and fast navigation

Show progressive part bounds separately from the active document, with
decoded counts and a stable Cancel action. Discard incomplete candidates.
For eligible CPU scenes show a navigation preview badge, an optional
Fast navigation switch and the count of reduced draws in the report.
Return to full resolution when input stops. Measurements, cuts and close
inspection always use full detail. Test on the 500-spacer fixtures.

## Supplier inspection (S26.3)

Open `?demo=review`, isolate and section the rollers. Check the 200 mm
Z extent and 8 mm gap. End the section and move the camera to inspect the
witnesses. Changing the gap requirement from 7.5 to 9 mm must clear the
prior record, then report a −1 mm margin on recheck. Save JSON before
restoring the prior visibility. Verify that new input, closing the panel
or changing the document prevents stale results from appearing.

## Local review exchange (S26.4)

With the roller example at revision A, isolate, zoom, section, check and
comment on the pair. Save a package and load it into a fresh copy.
Verify two visible rollers, both caps, the comment, the 200 mm and 8 mm
readings and the clearance markers after ending the cut. Change the
camera and reopen to compare projections. With revision B the same
package must fail without editing visibility or restoring the cut.
Keep **Save inspection JSON** available as the existing report export.

## Saved distances (MEAS-02)

Close Review on the roller example. In Measure, choose Part, measure
rollers 5–6 and save the gap with 8 ± 0.1 mm. Add the 4–7 reading.
Clear the active reading and choose Front. Check both labels and hide
roller 4 to verify only its label disappears. Restore visibility, edit
the second title, remove and undo. Export CSV and JSON. A fresh model
must start empty. Reopen JSON to recover 8 and 112 mm and the title edit.
Reject corrupt or mismatched batches without changing the list.

## Saved triangles and angle checks

Measure two perpendicular boundary edges at nonzero offsets. Save the
perpendicular and angle as independent rows. Verify three side lengths,
a right-angle mark, a degree badge, separate limits and the CSV header.
Clear the live pair. Orbit, hide and restore a part, and reopen the v2
file on matching geometry. A v1 file must keep numeric values without
adding a triangle at an arbitrary point.

## MEAS-02 · Single feature annotations

Enable Save for one Edge, Midpoint, Face, Circle or supported CAD face.
Show one value or offer the valid choices. Clear limits on choice change.
Use R, Ø, L and A prefixes. Project the saved endpoints or area anchor
after Clear and camera changes. Allow edit, hide, undo and exchange with
the existing list. Keep area comparisons in mm² with mm² or in² display.
Budget 16 KiB growth over 1,310,349 bytes. No new dependencies or
automatic remeasurement.

## MEAS-02 · Explicit mesh revision review

Show Linked mesh feature or Snapshot in Saved. Open JSON on changed
geometry offers Remeasure for linked features and explains skipped rows.
Show old and new readings, recalculated limits and part identity. Start
unchecked and append accepted proposals in a single undo step. Do not
alter existing labels on discard or cancel. No new dependencies, motion
or native CAD links. Budget 18 KiB over the v46 standalone build.

## MEAS-02 · Linked mesh pairs

Show Linked mesh pair in Saved. Display the method, both snap modes
and part names in review. Show any new extension, perpendicular legs and
current tolerance status. Keep selection explicit and undoable. No native
CAD remapping, section restoration, motion or new dependency. Keep the
standalone build within 16 KiB of 1,324,905 bytes.

## MEAS-02 · Manual mesh reference repair

On changed geometry offer Repair for a failed link and Pick again for an
existing proposal. Start with no active pick. Show the original order and
method, gate Review on valid replacements and return to the same row.
Cancel preserves the previous selection. New picks require fresh approval.
Compare both part identities, values and current limit status, then verify
Add selected, Undo and Redo. Keep growth within 16 KiB of 1,331,606 bytes.

## MEAS-02 · Native reference repair

Offer manual review on a changed STEP model with CAD-only or mixed rows.
Permit in-place repair of a saved native reading. Lock CAD face selection
during repair, show quantity and support requirements, compare old and
new values and flag any larger solver tolerance. Start unchecked. Discard
or cancel must leave the saved list unchanged. Confine acceptance to one
undoable change. Keep growth within 16 KiB of 1,336,060 bytes.

## MEAS-02 and DOC-01 · Linked STEP review and saved projects

Label linked CAD readings. Start suggestions unchecked and permit a fresh
pick. Export the entire draft comparison. Save committed dimensions and
notes with the project, show the count in Save As and reopen with a clean
history. Preserve older files and exclude pending picks. Keep standalone
growth within 16 KiB of 1,342,612 bytes.

## STEP inspection, saved readings and engineering reports

Save a gap and axis angle on the spacing sample. In the revised STEP,
move placement #20 to (0, 0, 22) mm and point #21 along Y. Expect two
unchecked suggestions at 23 mm and 90°. Verify Changed 2, Outside 0,
Unresolved 0. Filters preserve original list indices and selections.
Search hidden and out-of-limit readings. Restore a local copy only for
matching geometry. A changed copy or unavailable storage stops autosave.

Verify the roller's local Z points along world Y. Apply a saved density
to both solids, check principal moments and export both CSV rows. Removing
a preset leaves both assignments intact. Allow 24 KiB over 1,349,805
bytes for this batch and 4 KiB additional STEP worker source.

## v87 project and inspection evidence

The optional project view selects .km version 5. Preserve the camera, section and fill, display mode, grid, source colours, visible selection, units and precision on normal save and opt-in autosave. Validate before replacing the document. Existing versions 1–4 retain their original payloads. Transient gestures and unfinished inspections stay outside the archive.

After saving or reopening a review package, compare receipts from the same package. A receipt includes geometry and package hashes, revision, part IDs, limits, measured extent, gap, status and elapsed session time. Times start at panel open and end at measurement. The receipt omits camera coordinates, the source geometry and comment. It is unsigned. A mismatch over 0.000001 mm is flagged for investigation. The comparison threshold describes numeric repeatability only. Refer to [field validation](../../VALIDATION_V87.md) for the pilot.

## STEP linkage playback

Open a multi-part STEP, clear selection and choose Motion. The Viewer looks for a supported drive and a matching world axis. Selecting a shaft first constrains detection to that occurrence. Auto uses the linkage and has no gear follower choices. A saved manual train can switch to automatic motion without changing the source file. The single part and manual ratio choices are for deliberate overrides. If recovery fails, keep the model at rest and offer Whole assembly.

- Rotate around the inferred shaft to operate the mechanism. The housing stays fixed. The displayed angles are relative to the imported pose. A negative change can be a local pitch reduction while the hub continues to turn forward.
- A transverse rotation is a rigid placement about the selected part's bounds centre. Whole assembly uses the same pivot for every visible part. Slides in this panel are also rigid placements. Separate axis previews start from the imported pose.
- Play integrates an illustrative motor under gravity. Coast removes the motor torque and Reverse changes its sign without reversing the instantaneous velocity. Pause preserves speed. Editing position resets speed. Apply stores the pose parameters, returns to rest and leaves CAD measurements unchanged. Reopening the panel starts from the saved position at rest.
- A version 6 STEP project stores the scope and input frame. Rebuild from the embedded model on load. Older studies remain manual. Do not run single-part clearance or report contact results for automatic motion.

[Browser coverage](../../tests/viewer_linkage.py) uses the motion_lab.py harness with KM_VIEWER=1. The ordinary case imports the bundled four-bar. KM_STEP and KM_CHECK_SWASH=1 enable the private rotor case. KM_PROFILE=1 records animation callbacks and observable angle updates. The test checks for a single solve through playback, mode changes and reopening. Do not distribute the private CAD or screenshots.

### Swashplate actuators

For a supported automatic drive, A, B and C identify the three rods by one-based occurrence number. Enter changes in mm, then use **Set strokes**. Review the active values and tilt. Zero returns all three to their imported lengths. Pitch changes use each grip's own axis. Opposite pitch signs do not indicate counter-rotating hubs.

Apply motion stores the last accepted changes with the axial study. Nonzero changes use STEP project version 7. On reopening, resolve the study from geometry or use a matching cached path. A change of driver or scope starts a new study. A transverse rotation still uses the imported assembly. See [solver assumptions](../sdk/SPEC.md#three-actuator-swashplate--v120).

### Moving actuator controls

Open **Hydraulics & forces** to inspect example effective area, per-leg flow, required axial force and differential pressure. Set strokes and Zero now move continuously. When the shaft is paused the actuators still move, with the shaft held. When playing, the motor keeps its speed state and torque command. The panel shows active lengths relative to the imported pose. Apply motion is disabled until the final setting is reached. Only the final lengths are saved. Hydraulic settings apply to this control session. See [assumptions and numerical limits](../sdk/SPEC.md#flow-limited-actuator-travel--v121).

## Actuator cutoff

Hydraulics & forces shares the [v122 pressure cutoff](../sdk/SPEC.md#actuator-pressure) with Motion Lab. Enter zero for unlimited differential pressure. A positive limit stops a new stroke request if any leg exceeds the configured value. Contact and blade settings are available in Motion Lab.

## Stitch physics

Open `?demo=stitching-pen&study=physics` or choose **Physics** from the example.
Only that example loads the dedicated study. Drive shows the spindle,
linkages and live wheel torque. Lock wheel, disconnect either needle,
reduce the available torque, block the A slide or remove the loop spreader
in Test failures. Estimates lists the active links, load and angular position.
Switch between the cutaway,
cloth, underside, reel and entire pen. The seam view hides metal and trims
the upstream supply to show the deposited path. Press once advances to the
end of the current cycle. Run advances up to six cycles per batch. Stop at
12 stitches or at the first failed constraint. Playback targets 1.2 s per
press or 4.8 s at quarter speed. Changing speed leaves solver time steps
unchanged. Slow devices may take longer. Playback respects reduced motion
and pauses while hidden. Pickup follows the jaws while retaining orbit and
zoom. The moving twill texture illustrates cloth displacement. Local WebGL
shadows and CPU depth shading are enabled only inside the study. Failure presets
start independent trials. They are commands and do not add document fields.
Closing returns to the original paused animation and frees the study view.
[Model and limitations](../sdk/SPEC.md#filament-and-stitch-study) ·
[Touch browser checks](../../tests/stitch_physics.py).
