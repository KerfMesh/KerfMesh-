# INT-01 · Interior Designer 0.31.0

Pinch with two fingers to zoom. Changing orientation, switching workspaces or leaving the window cancels the active gesture. A cancelled rotation restores the previous preview. The room renderer pauses when the page is hidden and redraws on return.

**Trace room in AR** accepts three ceiling points (back left, back right, front left) and any level floor point. **Force selection** accepts an approximate tracked ceiling edge. Review the inferred rectangle before accepting. Floor-first tracing remains available. Furniture and distance measurements retain their own steps.

Start an independent hybrid instance through the public Studio service.
Use one 5.6 × 4.4 × 2.85 m room and the four original placed components.
The six tray shortcuts include Bench and Chair. Open Library for 510 more pieces.
Verify 50 mm snap, placement cancellation, a fresh ID per copy and undo.
Reject an edit that overlaps the sofa with the table. Reject files over
200 KB, duplicate IDs, unsupported versions and unrecognized finishes.
Projects are local files. No external assets, uploads or pricing calls.

## Property controls

Open Design and swipe the scene selector on a phone to switch between the room and furniture. Width, depth and height share a row. Position and rotation follow for furniture. Tap a finish swatch, snap angle, measurement source, floor plan, opening or hinge icon to stage a choice. Check the proposed estimate before applying. Cancel discards the proposal. Invalid proposals show the validation message and block Apply.

The controls use the current input descriptors and document binding. Rotation snap remains a room setting even when reached from furniture. Physics pairs related simulation settings, and Budget groups prices and rates. Locate focuses the current choice or input. Run tests/interior_controls.py after building to check the responsive inspector.

## Acceptance checks

Test a 90° cabinet hinge and a 376 mm stroke within 0.01 rad or 1 mm
for the reference design. A bench in the swept path must stop the hinge.
Separate changing a pose from changing a design. Check the synthetic
COST-01 amounts to one paisa, verify export after reopening, and check
that applying a new material updates both views and the usage tree.
See tests/interior.test.ts and tests/dynamics.test.ts.

Keep the add-in entry under 30 KiB gzip, the rendering worker under 150
KiB raw and the separate on-demand physics worker under 2.2 MB raw.
Abort workers on close. Use identical shape geometry during motion.
Reduce pixel and ambient occlusion sample counts only. Interrupt final
shading between bands when the camera changes. Measure
device responsiveness separately. Measurements here do not establish
production performance or structural safety.

## Navigation and placement

At 320 and 390 CSS pixels, verify zoom and Fit with the inspector open
and closed. Check that two pointers pan and pinch around their midpoint
without committing a furniture drag. A two-finger twist turns Room and Lens within their standard angle limits. Plan and Front keep a fixed orientation. In Room, orbit over a cushion with
Orbit and over clear floor with Move. Verify fixed scale, curved edges,
artwork and foliage. Compare at the same resolution using
tests/interior-interaction.test.ts. In Plan, drag a cabinet from the tray
and the full library. Check cancellation, blocked drops, undo, estimate
and the two position fields after moving an existing copy.

## Occurrence rotation

Positive degrees run clockwise in Plan. The SDK accepts radians for
obstacle yaw. Test the sofa against the left wall, find free space, place,
undo, redo, save and reopen. All meshes share their occurrence pivot.
Collision checks cover candidate poses. Use independent fabrication checks.

## Manual rectangular rooms

Reproduce the empty and furnished fixtures in tests/interior-manual.test.ts.
Set dimensions, opening offsets, source and uncertainty through Inputs.
Keep retained furniture visible to Rapier and omit it from new purchase lines.
Duplicate and replace are proposed purchases. Verify CSV allocation, price
changes, undo and version 2 round trips. Older files default to design dimensions,
standard openings, staging on and proposed furniture. Window and door sets
are priced per unit. Width and height affect wall paint. No camera is requested.

## Selection and physics

Select each furniture kind, including an existing item. Push in a plan
direction. Check the sample sofa against the table to the right and wall
to the left. Verify a single undo restores an accepted position. Switch
targets during playback and confirm old results cannot be applied. Cabinet
loads, masses and push forces must remain independent after save and reopen.

The study runs for 2 seconds at 120 Hz. A 0.4 second force acts along one
plan axis with gravity, floor support, friction 0.45 and locked rotations.
Other occurrences are static boxes. The final placement excludes penetration,
rounds toward the starting position to a millimetre and requires explicit
acceptance. Use measured masses for comparisons. This approximation does
not model tipping, strength, moving neighboring bodies or floor coverings.

## Manual camera placement

Select **Place in camera** for an existing piece or **Camera** in a new placement preview. Without immersive tracking, the shared camera opens with a simplified solid built from the selected furniture recipe. Drag to align, rotate the view and adjust visual scale. Enter dimensions in metres, the centre offsets from the left and back walls and the rotation in degrees. Shared dimensions of linked copies remain editable in Design. Review position checks the modelled clearance. Choose Preview position, then Place to commit. Cancel discards the draft. Without a pin, realign after moving the phone.

**Scan room** opens the same manual camera without depth support. Set the measured width, depth and height of the outer room bounds. Apply room dimensions validates the layout and preserves furniture and openings. Undo restores the earlier layout. This preview does not detect objects, calibrate a ruler or infer measurements from pixels.

**Touch controls in the camera preview**. Drag one finger to rotate the 3D model. Slide two fingers together to reposition it, pinch or spread to zoom around their midpoint, and twist to turn the overlay on screen. These gestures also work on a room photo. Choose **Move** for one-finger movement or **Reset** for the initial view. Tap **Unpin view** before adjusting a pinned model. View changes leave dimensions and project coordinates intact.

**Return to a pinned view without AR**. Align the model in live video. Include several distinct stationary details across the frame, such as shelves, door frames or a sign. Hold still, tap **Pin this view** and wait for **View matched**. During a brief interruption, **Checking view** holds the last alignment for about half a second. Longer losses hide the overlay until the view matches again. Aim back from approximately the same spot and pause. KerfMesh shows the model again when it recognises the original view. Tap **Unpin view** to adjust the alignment or choose a different wall.

Matching estimates screen position, tilt and scale. Large viewpoint changes, blank surfaces, repeating tiles, moving objects and lighting changes can prevent a match or cause misalignment. Check the position visually. No physical depth, hidden surfaces or true 3D camera pose are inferred. The pin is local to this open live preview and clears when the camera stops, the view size changes or the preview closes. No video or reference features enter the project file.

**Using a phone without AR**. Allow camera access when prompted. If playback needs a gesture, tap **Play video**. Use **Retry camera** after changing permissions or closing a competing app. If an in-app browser blocks video, save the drawing before switching. Try **Open in new tab**, or choose **Copy link** and paste it into Chrome or Safari. A page that forbids the camera can still offer the system photo picker. The link opens the planner without unsaved edits. Reopen your saved project to continue.

**Take photo** or **Choose photo** lets you align the 3D preview manually over a still image when live video is unavailable. The picker accepts JPEG, PNG or WebP up to 20 MB. Images are temporary and stay out of project files. Use **Remove photo** to clear the backdrop or **Start camera** to replace it with live video. Enter real measurements by hand. Zoom and drag only change the preview. Use a live stream to pin a view.

Video is local, silent and transient. Stopping the camera, hiding the page, switching apps and closing the preview release the stream. If access fails, manual inputs and 3D alignment remain available. An explicit AR denial leaves the normal camera as a separate choice.

## CAP-01 · Camera ruler

Launch Design, choose Living room or one item, then Camera ruler. The
dialog must open without a permission prompt. Enter the measured length
of a visible reference. Face a flat wall directly, with the reference
flush to it. Start the camera and pause the live view. The first two taps set the scale and the next two set the target.
Verify point placement in portrait and landscape. Arrow keys move the
cursor, Shift increases the step and Enter marks a point.

Use a 300 pixel reference of 1000 mm and a 540 pixel span for 1.80 m.
Reject it for room width. Check a cabinet with space around it. Apply,
undo, redo, save, reopen, check cost and change the reading manually.
Only that field's observation should clear. Test both permission denial
and closing before permission resolves. Check the camera indicator on
freeze, page hide, dialog close and app disposal. Inspect storage and
network for raw images. A project stores only scalar observation data.
Do not infer accuracy from on-screen rounding. No pose tracking, surface
detection, depth, lens or perspective correction. Physical validation
against a tape or laser on representative phones remains open.

## CAP-02 · Guided scan preview

Start from Scan room. Permission is requested only on explicit start.
Capture up to eight 32 × 24 depth grids per second in local space.
Use one in-flight packet, at most 60,000 voxels and 1,200 frames.
Discard the worker on exit or tracking reset. Reject missing surfaces.
Review approximate bounds and remove candidates before replacing the layout.
The colour sweep samples 18 central patches per surface. Retain only two
RGB colours. Check denial, cancellation, site switching and session exit
on real hardware before claiming support. Compare to measured controls.

Scanned dimensions carry source and time, with unknown uncertainty.
A depth reading uses referenceM zero to indicate no planar calibration.
Generic boxes remain existing until replaced. Shapes, orientations, finishes
and mass values are estimates. No opening or rug is included by default.
Test the undo history, Inputs corrections, rendering and budget after reopen.

## CAP-01 / CAP-03 / CAP-05 · Tracked preview

The planar ruler remains separate from hit testing. On a compatible device
allow immersive AR after tapping a tracking control. Hold the reticle still
for five samples within 4 cm. Verify tracking interruption, cancellation,
Back and closing the add-in. Check all corners, heights, two-point distances
and the floor outline against independent references. Limits on drift between
marks remain unverified. Tracked AR readings use zero referenceM.
Check the .kms round trip with tests/interior-tracked.test.ts and verify
alignment manually before merging. Geometry exports can reveal a floor plan.

## COST-01 · Supplier comparison

Use the exported KerfMesh rates v1 template. Verify supplier, source,
effective date, each SKU and unit, whole paise, rejection of incomplete
sheets and identical totals after reopening the room. Compare materials
plus labor, installation and delivery, then discount, contingency on the
reduced amount and finally tax. Each adjustment rounds to the nearest
paisa with half rounded up. Percentages allow two decimals. Rates loaded
from a file remain unverified supplier claims. Editing one flags the card
as locally changed. See tests/interior-costing.test.ts.

## PHY-03 · Static support preview

Use tests/interior-stability.test.ts. A synthetic 100 N centred weight,
1 m front-to-back span and 20 N forward force at 1 m above the floor
produce projected reactions of 30 N rear and 70 N front. Check the 50 N
boundary, reversed directions, 90 degree rotation and excess friction
demand. Compare a cabinet before and after drawer extension. Reaction
pairs project the same load onto two axes. Never sum all four numbers.
The assumed support rectangle, centred mass and friction require separate
validation. The tool makes no strength or safety determination.

## E3 / E4 · Perspective

Check Lens at fit, then zoom around an off-centre pointer. Pick furniture
before and after orbit and verify the selected footprint, handle and
floor drop target. Exercise portrait and landscape layouts, grazing angles
and the horizon. Tests in tests/interior-interaction.test.ts cover the
inverse projection and moving versus settled IDs. The perspective eye
remains outside the scene. Fit uses the room diagonal to avoid automatic
zoom during orbit. Compare thumbnails, plan dimensions and shadows after
returning to the orthographic views.

## ADD-02 · Local project activation

Exercise project versions 1 and 2 with and without the application ID.
Check malformed geometry, wrong owner, disabled package, local file
denial and cancellation. Confirm the previous workspace remains active
after failure. Check the same design can be opened twice with independent
histories and budgets. See tests/studio-project.test.ts.

## LIB-01 / INPUT-01 / COST-01 · Local linked sets

Configure and cancel a component before placing it. Place a linked copy and
verify eight shared fields across two members. A conflicting edit or overlap
must leave the entire design and its history unchanged. Compare finishes,
exclude an existing piece, undo and reopen with unavailable device storage.
Exercise revision checks from two workspaces and reject a stale update or
removal. A preset revision is an explicit library write. Room history only
tracks adoption. See tests/interior-linked.test.ts and tests/interior-library.test.ts.

## Room and workspace checks for 0.16.0

Apply the default L-shaped recess. Expect 23.44 m² of floor, no furniture
inside the recess, and a matching plan outline in the exported SVG. Check
a right-hinged door without a window. Exclude paint from purchases and
confirm the wall remains visible. Save as version 3 and reopen alongside
a version 2 room. Check independent friction and push duration on two
pieces. Compare static loads in opposite directions after shifting mass.
Enable recovery in one workspace. Apply a change, restore into another
workspace and confirm that both documents remain editable. Delete the
test copy. Validate the hardware-dependent capture flow on a supported
device before accepting the capture epic.

## Checks for 0.16.0

Drag the plan width from 5.6 m to 5.8 m. Check the sample area of 25.52 m²,
cancel without mutation, then repeat and commit. Open Project budget.
Verify independent pack rounding and charge totals for two distinct room
IDs. Reject duplicate IDs. A missing price must keep the total incomplete.
Verify replacement of a scanned proxy retains its existing status and
confirm the tracked placement review shows only modelled clearance.

## 0.17.0 · Plans, scans and cabinets

In Plan, drag a room, opening or recess handle or use arrow keys for 50 mm steps from the current value, clamped at the limit. Tap to reach numeric editing. Confirm the proposal before the room changes. During scan review correct a type or review a unique rescan orientation. Check two-point readings against a physical measurement. Hit spread describes repeatability only.

Budget shows a sheet allowance for proposed cabinets on 2440 × 1220 mm stock with 3 mm kerf. CSV contains all placements and flags oversize pieces. This leaves the quoted cost unchanged. In Physics the selected cabinet offers an illustrative shelf study using an assumed uniform 18 mm board and the drawer payload as a hypothetical centre load. The reported bare-board frequency excludes this load. Treat results as examples only.

[Plan and review checks](../../../tests/workshop.test.ts) and [packing and worker checks](../../../tests/engineering71.test.ts) cover bounds, cancellation, reference values and incomplete layouts. Hardware validation remains open.

## 0.18.0 · Five supported plan types

Choose Living room, edit Floor plan, then apply. A front or right notch adds two returns. A central column adds four interior faces and removes its footprint from the floor. Recess sides stay at least 0.5 m from adjacent walls. For centred cuts the opposite edge follows symmetrically. The same bounds drive planning, static clearance, movement and collision studies. The wall schedule shows metres, square metres and skirting with the doorway deducted. The room snapshot transfers a bounded set of conservative boxes to Duct Planner.

Physics shows the selected item's first static tipping or sliding threshold for each plan direction, a separate limiting-axis calculation and five hypothetical drawer positions. The export includes force and moment residuals. The model assumes an unanchored rectangular base. Use independent verification for any real application. See [reference checks](../../../tests/room72.test.ts).

## v74 · Reviewing openings

Scan room uses a 100 mm grid on each aligned wall. Coverage means the fraction of grid cells with a near-wall sample, including the unobserved edge bands in the denominator. It cannot quantify accuracy. A gap alone yields no suggestion. The worker looks for contiguous cells containing repeated returns 0.22–2.5 m beyond a wall, rejects near-wall occlusion, and requires 70% interior fill plus sampled boundary strips. No pixels or raw point arrays enter the scan file. Low openings reaching the floor band are projected to the floor. These heuristics can miss glass, closed doors, furniture or an unobserved frame and can mistake a deep niche for an opening.

Dashed marks show hypotheses. Rotate the scan to put a door on the back wall or a window on the left. Include or skip either, then confirm with Create room. Rotation resets the choices. Undo review restores the earlier orientation and choices. Merge retains the original architecture. Saving a .kms includes bounded suggestions, never authorizes them for the next import and never includes a budget. The editable .kmi retains accepted dimensions as approximate depth observations and excludes existing openings from purchases. Door swing direction is a default to inspect manually.

[Tests](../../../tests/openings74.test.ts) exercise synthetic depth packets, clean and jittered sweeps, occlusion, pose changes, cost, save, merge and undo. Physical WebXR validation is outstanding.

## v76 · Capture readiness and measurement comparisons

A thin band at the end of a wall could previously be mistaken for a complete side of the room. Review now requires at least 18% sampled area per wall and three consecutive room solutions with at most 80 mm spread on every axis. Interrupted tracking and sparse packets clear review readiness. A 3.5 s timeout expires a stalled result while the worker is collecting. These thresholds guide sampling. They cannot guarantee accuracy. A captured room still needs manual review.

Run `node --expose-gc --import tsx scripts/capture-replay.mjs 8 384 0` for the synthetic cases. The source generates camera poses and optical-axis rays into a known 5 × 4 × 2.8 m volume, with and without box occlusion, missing data and simulated openings. An early 2 m error in the initial framed sweep fell to at most 40 mm across the eight replay scenarios after gating. Final room dimensions were within 20 mm in this fixture. Estimated opening widths varied from 0.8 to 1.0 m against a 0.9 m reference. Neither the synthetic geometry nor Node timings predict physical-device accuracy or frame rates.

For a device comparison, establish a rectangular reference room in Design, use Tape or Laser as the source, and enter its measured width, depth, height and any known uncertainty. Never use a prior camera reading as an independent reference. In Scan room open **Check scans against tape or laser**. Compare 1–12 independently recorded .kms files for the same room and method. Confirm orientation manually, using Swap axes where necessary. The report gives signed differences, absolute and percent errors, bias, repeatability and last-minus-first change. Zero reference uncertainty is treated as unknown. Timestamps are checked for duplicates but cannot establish provenance. Export only if comfortable sharing dimensions and measurement times. The comparison is temporary, local and separate from the editable project. No rating, supplier status, approval or camera calibration is inferred.

## v78 · Room finish schemes

Open Budget → Room finish schemes. The comparison loads on expansion. It uses
the active room's rate card, waste, charges and budget. Four curated schemes
and a per-piece lowest listed rate option use registered finish choices. The
latter compares unit prices, with the current finish winning ties. It makes
no claim about availability, supplier terms or minimum invoice value.

With scanned colours enabled and a stored wall or floor tone, a sixth option
uses squared distance between unlit RGB values. The sofa and planter use the
wall colour. Other pieces use the floor colour. A single available tone covers
both groups. These are visual suggestions only. Lighting and camera response
affect colour matching. No imagery, recognition service or new storage is used.

Existing furniture and all pieces linked to it are kept out of room schemes.
The preview shows a copy in the viewport and the proposed total. Apply commits
the registered finish fields as one undoable edit. Cancel restores the room.
The comparison CSV contains numbered components, finishes and whole-room
totals in INR. A missing price is incomplete and disables the affected choice.

## v80 · Device checks, AR distance and partial room updates

1. **Placement and recovery.** Tap a component to preview it. Direction buttons move it by 5 cm. Check its announced position and any obstruction before choosing Place. A second finger cancels a tray drag. In Apps → Device recovery, a paused copy can retry its original slot even at the eight-copy limit. A changed generation blocks the retry. Save a file first if storage is limited. Project byte counts exclude browser overhead and other stored data.
2. **Device benchmark.** Open the zoom percentage → Run benchmark. A separate renderer uses the standard four-piece daylight room. The first result includes worker startup. After two warmups it measures 24 moving frames at 512 × 320 and four settled frames at 960 × 600. Compare median and p95 across repeated runs on the same device. Settled p95 is the maximum of four observations. Export benchmark excludes the current room. These are worker round trips, separate from the existing dispatch-to-canvas readings. The test stops on cancellation, hiding the page or leaving the workspace.
3. **Two-point AR.** Camera ruler → Measure in AR shows straight-line distance, horizontal length and signed rise. The start and end spreads give the largest deviation from each five-sample mean in mm. They cannot establish calibration or absolute accuracy. A mark expires after 350 ms without a fresh hit. Review applies the rounded straight-line length only. Verify on site before use.
4. **Partial scan.** For the same rectangular room, import a smaller measured rectangle in Scan room → Merge items. Preview partial alignment appears only for a unique quarter turn and translation. Check the rotation, X/Z offsets and maximum centre mismatch against fixed furniture. At least two distinct existing, independent matches must be 750 mm apart or more. Each matches by category and dimensions within 80 mm. Generic objects cannot be anchors. Height agreement must be within 120 mm, with centre residuals and edge overshoot at most 60 mm. These are matching heuristics. There is no scaling or shear. Selecting an update is optional. Changing the scan cancels alignment. Apply merge checks collisions and keeps the room shell and unrelated items. Undo reverses the transaction. This workflow needs a bounded .kms scan or equivalent review draft. It cannot infer missing walls from an incomplete live sweep.
5. **Scan checks.** Live depth review offers Scan performance. It records the first review frame, tracking pauses, minimum wall coverage, worker times for up to 120 recent reports and the number exceeding the 125 ms sample interval. An unresponsive worker stops after 5 seconds. Exported timings omit geometry and images. In the tape/laser comparison, Export errors only omits room sizes, individual readings and timestamps. The full comparison still includes them. Neither report verifies hardware or grants fabrication approval.

## v81 · Room collections

Open **Library +510** to browse all 516 built-ins alongside any saved presets. Choose a category or search for an alias such as *almirah*, *study table* or *TV stand*. Grid and list share the same filters. New model descriptions list width × depth × height in mm and an illustrative mass. Choose Configure for dimensions in metres, mass in kg and a compatible finish. Preview, turn, move and place. Replace groups alternatives by room. Correct type → More furniture reclassifies a scanned box while retaining its measured dimensions when they fit. It does not add automatic recognition.

The [catalog](collection/catalog.ts) is a separate on-demand module. Six starter shortcuts work without it. The Library, replacement picker, saved components and file readers load bundled definitions before use. Thumbnails use the room renderer with a local queue. No product downloads, external suppliers or camera access are needed for manual design. A room still supports 32 placed objects. New names require this version or later when reopening projects or importing backups.

The [model helpers](collection/model.ts) scale each design inside its footprint. The push and clearance tools treat each piece as one oriented box. Legs, voids, individual drawers and appliance operation are outside that model. Only the original Cabinet has articulated drawer and hinge tests. Verify actual mass, support and measurements separately.

Material allowances use the largest rectangular face of each panel for 18 mm plywood and two faces for finish, including round or profiled parts. Cushions use bounding volume divided by 100 mm for foam and box surface area for upholstery. Drawer boxes include bottom and side allowances. Pulls, slides and hinges are counted where specified. Accessories, mirrors, appliances and plumbing are excluded. These illustrative estimates are unsuitable as manufacturing cut lists or supplier quotes. The cabinet nesting report remains specific to Cabinet. See the [collection checks](../../../tests/collection81.test.ts).

## 0.24.0 · Room editing and capture review

- Open a different .kmi project, apply a change and choose Apps → Device recovery → Download current project. Reopen the file and check the new document ID and edit. The download uses the committed project even when autosave has paused. A stored download uses the selected generation. A cancelled drag must ignore a delayed touch click while still permitting keyboard activation.
- Living room → Floor plan offers eight templates. Offset front notch uses Cut from left, Offset right notch uses Cut from back and Offset column uses both. Measure to the nearer edge of the cut in metres and leave 0.5 m on each enclosed side. In a 5 × 4 m room a 1.2 × 1 m column leaves 18.8 m² of floor. Check the plan, 3D, clearance, estimate and .kmspace transfer. Arbitrary wall chains remain open.
- In Camera ruler, choose Compare another reading and mark the same endpoints again. The change uses the original AR lengths when available. Camera lengths and the applied latest reading are rounded to 10 mm. Repetition checks consistency only. Switching dimensions clears the comparison.
- In scan review, Match by size compares nominal width, depth and height across the 516 built-ins, including a quarter turn. Each difference must be within 120 mm and 16% of nominal. Inspect up to three alternatives and confirm type and facing. A turn swaps the local width and depth along with their measurement records. Undo review restores the earlier classification. Sizes alone cannot establish identity.
- Scan room → Check scans against tape or laser accepts a review limit from 1 to 500 whole mm. Use at least three independently timed scans of the same room, axes and method. Each axis uses the largest observed absolute error plus the declared reference uncertainty. Unknown uncertainty blocks a positive result. The review summary omits room dimensions, dates and individual readings. Always check dimensions on site before fabrication. Device accuracy remains unverified.

## PHY-03 · Static contact and independent validation

Select a component and open **Physics**. Record the mass and floor friction source and revision together (up to 120 characters). Older documents open without a declaration. Save and reopen, then change the mass, friction, dimensions or finish. The declaration clears unless explicitly supplied again with that edit. Undo restores it. A declaration records provenance only.

Under **Push limits by direction**, export support diagnostics. In addition to the closed envelope, the JSON records the current extension, component definition, mass, friction, gravity, finish and source. Inspect weight alone and four directed pushes. The two perpendicular pairs are edge resultants, not four independent feet. The report withholds reactions at loss of support or friction. No impact, anchor, structural capacity or safety conclusion follows.

The [worked statics example](https://batch.libretexts.org/print/Letter/Finished/eng-91439/Full.pdf#page=125) gives a 588 N weight. With a 1.5 m lever arm and a 3 m push height, the balance point is 294 N. Sliding would require 364.56 N at the stated friction. The [tests](../../../tests/engineering84.test.ts) bracket the tipping threshold and independently sum world-coordinate moments about four edges in 1,056 cases with offsets, rotation and directional loads.

## v0.26 field checks

In Library, review changes before applying a .kmlib backup. A newer patch of the same preset kind can update the definition. Existing occurrences retain their pinned settings. Stale previews, older revisions and conflicting duplicates are rejected.

A complete INR rate file may include a quote object with number, positive integer revision and until (inclusive ISO calendar day). The budget shows expiry based on the UTC date. A quote cannot expire before its effective date. A lower revision for the same supplier and number is refused. Conflicting prices or dates at the same revision are refused when the current prices have no local edits. Verify supplier identity and original rates separately.

For a tape or laser dimension without a camera observation, compare the reading before applying it. The signed error is the candidate minus the reference in mm. AR uses the unrounded segment. A zero reference margin means unknown. Export excludes endpoints, IDs and actual lengths. Keep the original manual value for subsequent tests.

## v0.27 · Expanded catalog and navigation

The [component index](../../../COMPONENTS.md) lists 36 retained identifiers and 480 new ones. Each of 24 families provides four base designs and five construction options per design. The descriptive name is the key in project files and local presets. Use 0.27 or later to reopen the new designs. The 32-object room limit and 64 saved presets are independent of catalog size.

A single on-demand module provides the 510 additional definitions and geometry recipes. The provider returns snapshots in groups of 192, 192 and 132 including the starters. The workspace displays at most 12 results per page. Search matches all terms across names, tags and metadata. Replacement and scan correction use paged category lists. The thumbnail cache retains the starters, Object and at most 80 additional models.

Mass, hardware and material quantities are estimates for planning. Quotes do not cover appliance internals, electrical fittings, plumbing or accessories. A lamp models the fixture shape only. Additional joinery and fixture details need supplier review. Scan matching suggests similar envelopes for manual review.

Camera-only frames reference the last full room in the render worker. A thumbnail cannot replace that room. Geometry edits, plan changes and motion poses refresh the geometry. Simulation playback and the workspace panel load when requested. The [build check](../../../scripts/interior-budget.mjs) measures generated JavaScript and enforces the existing entry and worker limits plus a 20 KiB compressed catalog limit.

### Library regression checks

1. Open the hosted preview with an empty preset store. Confirm the six tray shortcuts and 516 built-ins across 43 pages. Check the last page, then narrow the results with *globe lamp*. Five matches should remain.
2. Preview the shelf stand, rotate it, place it and verify the room total changes. Undo and redo must remove and restore the same piece and price.
3. Save a personal preset, close the panel and reopen Library. Reload with that preset still stored and repeat. The panel must settle without repeated provider refreshes. The source filter for KerfMesh Atelier must still show 516 built-ins, with saved items counted separately.
4. Check navigation while thumbnails render. Zoom, select, open Physics, then return to Design. A room frame must never display a thumbnail scene. Check that closing and reopening Apps and Inputs also works after the first lazy panel mount.

## Guest calculators

Tap a **unit ±** capsule to change the whole or decimal part of a measurement. **Entry unit** accepts metric lengths, inches or feet. Check the converted value before applying it. Room guide dimensions use up to three decimal places in metres and prices use two. The inspector keeps its usual preview and Apply changes workflow.

The [Interior Designer guide](https://kerfmesh.com/interior-designer/) and its six feature pages accept metric room and furniture dimensions. The room budget uses illustrative INR rates, the same material takeoff and integer paise totals as the editor. The cabinet and island use the catalogue's nominal dimensions and bounds. The public script has a 12 KiB gzip ceiling and runs without the model catalogue, renderer or account services.

- Room and 3D views try the furnished example, then a compact arrangement with the door swing reserved. They report an empty room when neither layout fits. The budget explicitly identifies that change in scope. The plan view always starts empty. Wall area deducts the sample openings fitted to the room.
- Furniture fit uses a centred sofa preview. Confirm it with Place. Wardrobe uses front view. The kitchen uses a centred 3.26 m wall run. These three layouts omit openings. Check appliances, doors, clearances and dimensions on site.
- Open in Interior Designer passes the allowed numbers in a URL fragment. Sharing the resulting link shares the inputs. The editor checks the complete set, ranges, precision and geometry. A malformed link falls back to the standard example. Saved projects take precedence. The regular save sign-in gate still applies.

Run the [handoff checks](../../../tests/interior-quick.test.ts) and [guest browser checks](../../../tests/interior_quick.py) after building. The latter accepts KM_CLIENT pointing at the packaged client to exercise anonymous acquisition attribution.
