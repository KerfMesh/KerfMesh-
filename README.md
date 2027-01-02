# KerfMesh platform

**[Practise pipe joints](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.duct&site=join)** · Start with one tube, choose Rectangle or Square, adjust the dimensions, then select a 90° joint and Add elbow + pipe. [Start a blank site drawing](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.duct&site=start).

**[Duct Planner](https://kerfmesh.ideallily8192.chatgpt.site/) → Site drawing → Try shop example**. Rotate the complete 3D layout or open Place in camera. For your own drawing, set the room and support spacing, join measured spans around a column, then place the hood and grill table. [Reopen and align a saved project](src/addins/duct/SPEC.md#site-drawing).

**Camera placement** · [Duct Planner](https://kerfmesh.ideallily8192.chatgpt.site/) → Place in camera. In [Interior Designer](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.interior), select furniture → Place in camera, tap Camera during placement or choose Scan room. When AR is unavailable, enter measured dimensions and align the 3D preview on the live video. Moving the phone requires realignment. Camera access is optional.

[Hosted accounts and Google setup](site/README.md) · [Owner analytics](https://kerfmesh.ideallily8192.chatgpt.site/analytics) · [Users and activity](https://kerfmesh.ideallily8192.chatgpt.site/analytics/users) · Open Profile in the top bar to manage sign-in. Guests can edit. Hosted project saves require sign-in. [Account](https://kerfmesh.ideallily8192.chatgpt.site/account) · [Privacy](https://kerfmesh.ideallily8192.chatgpt.site/privacy)

[Open Interior Designer](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.interior) → **Library +510**. Browse the [516 built-in components](COMPONENTS.md) or search for *globe lamp* or *twin basin drawers*. See the [ten product priorities](PRIORITIES.md) for the next releases.

**Apps → Assembly Lab** checks a sliding fixture, service path and bill of materials. Try the [native fixture and STEP comparison](examples/assembly-v1/README.md). **Climate Lab** estimates heat loss, fan flow and daylight. **Beam Lab → Run convergence check** includes the dynamic response. **Sketch Workshop → Drawing sheet** exports a section and detail as SVG or DXF.

**Apps → SDK examples** opens the [SDK 1.0.0 guide and templates](examples/sdk-v1/README.md). After `npm run build`, use `dist/sdk-v1/index.html` or `hosted/sdk-v1/index.html` to open a standalone 2D, 3D or hybrid panel designer. The build checks both SDK distributions.

**Interior Designer → Budget → Room finish schemes** lets you preview and price coordinated furniture finishes. Compare the options, including a match to enabled scan colours, and apply or cancel them together. [Details](src/addins/interior/SPEC.md).

**Cabinet Studio → Sheets** compares sheet layouts and costs. Step through the cuts and export passes and offcuts separately. See the [planning limits](src/addins/cabinet/SPEC.md).

**Scan room → Check scans against tape or laser** compares saved .kms dimensions with a manual reference. [Measurement guidance](src/addins/interior/SPEC.md).

**Apps → Home Designer** combines rooms on up to four levels. [Room exchange and limits](src/addins/home/SPEC.md).

**Scan room** can suggest a back door and left window when depth samples show a framed opening. Review each dimension before use. [Scan review](src/addins/interior/SPEC.md).

Open **Apps → Beam Lab** to compare a rectangular beam under distributed or concentrated loads. [Model, sources and limits](src/addins/beam/SPEC.md).

**v98** · On a phone, the plan and camera controls appear above the breakdown. Use **Edit dimensions & rates** for the active mode and **Tools** for presets and exports.

**v97** · [Estimate](src/addins/duct/SPEC.md#exhaust-estimate) combines pipe by metre, sheet by m², an adapter, an optional canopy and user-set charges. Open **Try a mixed example** to check ₹5,130.

**v96** · [Transition and panel drawings](src/addins/duct/SPEC.md#transition-and-panel-drawings) support seven dimensions, face alignment, developed sheet area, pricing and nominal SVG and DXF output.

**v95** · [Rotate a hood or duct](src/addins/duct/SPEC.md#3d-preview-and-live-placement). Try **Place in camera** on a supported device to preview straight sections during a live session. Physical validation is pending.

**v94** · Enter a single straight length or sketch the five sheets of a canopy from rim length, vertical height and editable defaults. See [2D drawings and pricing](src/addins/duct/SPEC.md#measure-and-sketch).

Duct Planner opens by default in the hosted app and development server.
Use Apps to switch, or open `?app=kerfmesh.interior`, `?app=kerfmesh.viewer` or `?app=kerfmesh.drawing`.
Viewer examples still open directly. If Duct Planner is disabled, Interior Designer opens when enabled, otherwise Viewer opens.
The standalone build remains the offline Viewer.

### New in v72

Use **Apps → Cabinet Studio** (`?app=kerfmesh.cabinet`) for editable cabinet elevations, doors, sheet layouts, deflection estimates, costs and an Interior preset. See [Cabinet Studio](src/addins/cabinet/SPEC.md).

Use **Apps → Duct Planner** (`?app=kerfmesh.duct`) to price round pipe by length or round, square and rectangular sheet duct by area or weight. Choose Section and Rates, then edit the route and export the estimate. In Interior Designer choose **Living room → Send to Duct Planner → Export room snapshot**, then **Import room** in Duct Planner. See [Duct Planner](src/addins/duct/SPEC.md).

Interior Designer 0.18.0 adds two notched floor plans, a central column, wall schedules and directional push limits in Physics. [All 50 changes and limits](ROADMAP_V72.md).

### New in v71

Open **Apps → Sketch Workshop** or use `?app=kerfmesh.sketch`. Edit the sample rectangle, change an edge to an arc, then try Revolve. Save a .kmsketch file for future edits. SVG and STL export sampled geometry. See [editor limits](src/addins/sketch/SPEC.md).

In Viewer, open **File formats and import report → Import report → Viewer recovery** to opt into local autosave for the current file. Changes save every 15 seconds. Three slots are available with a 28 MiB limit per copy, subject to browser quota. Anyone using this browser profile may access the files. Keep a separate download.

### Interior Designer · 0.17.0 preview

Drag a door, window or L-shaped recess handle in Plan, or focus it and use arrow keys. **Budget** includes a cabinet sheet layout and CSV. For an example calculation, select a cabinet and open **Physics → Illustrative shelf study**. The example uses assumed board properties and gives no load rating.

In Plan view, drag the width or depth label in 50 mm steps. The proposed
value and cost appear in the inspector. Choose **Apply changes** or cancel.
A tap still opens the numeric field. Replacing a measured object keeps
its existing status. Change that property to include it in purchases.

In **Budget → Project budget**, choose up to twelve additional saved
rooms. Distinct room IDs are required. Each room keeps its own rates,
pack rounding, tax and target. Export the combined CSV before editing
or leaving Budget. Comparisons are temporary and do not modify the files.

**Apps → Layout Lab** opens the shared document example. Choose a door,
hex fastener or datum symbol from Library. Set a position in either view,
then place it. Use **Inputs** to edit a size. **Apps → Workspace tools**
offers a quantity table, cards and a tree. Save as .kmlayout or export SVG.
On wide windows choose **Dock** to keep the workspace panel beside the app.

See [release checks](RELEASE_POLICY.md) and [the v70 review](ROADMAP_REVIEW.md).


Choose the room in **Design**. Change **Floor plan** to **L-shaped** to
cut a recess from the front-right corner. Choose the opening type and
door hinge, or turn off **Openings**. Apply changes before exporting the
dimensioned SVG plan. Select furniture and focus the canvas to nudge it
1 cm with the arrow keys or 10 cm with Shift. Enter places it and Esc cancels.

In **Physics**, set the selected piece’s friction and push duration.
Centre-of-mass offsets affect the static study only. Compare directions
and export the results as CSV. The zoom percentage opens frame timings.
In **Budget**, select up to five .kmr cards together to compare room totals.
Exclude flooring, paint or openings from purchases without changing geometry.

In **Apps and add-ins → Device recovery**, opt in per workspace to keep
the latest committed design on this browser. Anyone with access to this
browser profile may see the stored measurements and prices. Stop automatic
updates to freeze the copy, or delete it to remove it. Open a copy to work
separately. Keep project files too. Browser storage can be cleared or fill up.

Use **Back up presets** and **Review backup** in Library to transfer
local definitions. In **Inputs**, expand a branch with Right and collapse
it with Left. Move between visible headings with Up, Down, Home and End.
Clearing history preserves pins. Discard an individual staged edit to
remove its linked changes as well.

In **Library**, filter by material and choose **Configure**. Adjust width,
depth, height, finish and mass. **Preview changes** creates a placement
preview. **Place** commits it. The original definition stays unchanged.

Use **Linked copy** (Shift+D) to share size and finish. **Duplicate** (D)
makes an independent piece. In **Links and presets**, link matching pieces
already in the room or jump to another member. **Unlink** detaches one.
Position, rotation, purchase status and physics stay local to each piece.
Edit a shared parameter in **Inputs → Linked** to see every affected row.
One blocked member cancels the entire edit. Undo restores the whole set.

In **Budget**, choose a finish to preview the revised room total and
apply or cancel. The furniture CSV includes group and preset information.
Estimates use the current rate card. Default prices are illustrative.

To revise a preset, place it from **My components**, edit it, then choose
**Links and presets → Check for update → Save new preset version**.
This changes future placements on this device. Older rooms retain their
saved copies. Check for an update to review fit and price, then apply the
new size and finish to the selected piece or linked set. Applying an
update keeps local physics. Undo reverts the room. The device library retains its latest version.
Use this version or later to reopen rooms with revised presets.

Choose **Apps and add-ins → Open project** to open a .kmi file alongside
your current design. Switch between the two from **Running**. A disabled
add-in must be enabled before the file can open. Interior’s own **Open**
replaces the active design after checking for edits.

Choose **Lens** for perspective or **Room** for an orthographic view.
Drag empty space to orbit. Scroll or pinch to zoom, and choose **Fit**
to restore the current view. Plan and Front stay orthographic.

Select a component in **Physics**. Scroll to **Static support estimate**
to compare weight alone with a horizontal push. Adjust the static push
height as a percentage of the item height and the support inset from
each side in millimetres. Use **Slide drawer** for a cabinet to see how
extension affects the result. These are illustrative estimates only.

Open **Budget** and choose **Save rates** for a complete local .kmr
template. Edit its JSON supplier, source, effective date and unit prices
in whole paise. Use **Import rates** to compare totals and **Apply rates**
to confirm. The card must list every SKU once, in the same unit and INR.
Use **Edit rates** for individual changes. Expand each component in the
estimate to inspect net material quantities. The sample prices are illustrative.

**Scan room** opens a local guided scan without requesting a file. On a phone
with immersive WebXR, CPU depth and DOM overlay, choose **Start room scan**.
Near the centre, face the longest wall. Sweep slowly over the floor, four
walls, furniture and ceiling. Review the plan, remove unwanted candidates
and choose **Create room**. This replaces the current layout in one undoable
edit, preserves rates and budget, and excludes detected items from purchasing.
Check dimensions manually and add openings. Use Replace to choose furniture.

With WebXR hit testing, use **Trace room in AR** for three floor corners
and the ceiling. Use **Measure in AR** for a two-point reading. For
**Position in AR**, mark the back-left and back-right corners, aim at
the floor and review the outline. Confirm with **Place** in the editor.
Clearance checks consider only modelled obstacles.

Use **Save scan** to transfer a metric .kms file without video or prices.
Choose **Scan room** then **Import scan**. Rotate the plan until the
back-left corners align. **Merge items** keeps the current room and
skips conflicting items. All room dimensions must agree within 12 cm.

The preview estimates rectangular rooms 2–10 m wide, 2–9 m deep and
2.1–5 m high. It suggests chairs, sofas, tables and generic boxes by shape.
Partial views, mirrors, people, touching objects and tracking drift can cause
missed or incorrect objects. Verify with physical measurements. No accuracy
claim or full style recognition. **Scan wall and floor colours** samples live
video separately. It works without depth and changes only the palette.
Raw camera and depth frames stay in memory on the device.


**Camera ruler** estimates distances on a flat surface. In **Design**,
select **Living room** or a piece of furniture, then **Camera ruler**.
Pick the dimension and enter the actual length of a visible reference in
millimetres. For example, mark 1 m on the wall and enter 1000. Face the
wall straight on. Use **Start camera → Pause view**.
Tap both ends of the reference, then both ends of the dimension on the
same plane. Review the estimate and apply it to the design. Undo restores
the previous value. Manual edits remain available without camera access.

The image stays local and is discarded on close. The project stores the
source, time, reference length and approximate reading per dimension.
The general source and uncertainty fields describe other dimensions.
Perspective and lens distortion affect scale. Verify with a tape before
using a measurement for purchases or construction. Automatic scanning
and depth tracking are still planned.

Use **Design → New room** to start empty or measure the current layout.
Tap the plan dimension labels to locate width and depth. Edit the back door,
left window and measurement record in Room properties. Apply the edits together.
A new empty layout retains the current rates and budget and can be undone.

Mark retained furniture **Existing** to exclude its purchase price while
checking clearances. Duplicate creates a proposed copy. Replace previews a
new kind at the current angle. Review the INR change before committing.
Export furniture CSV from Budget to include existing and proposed items.

**Rotate a sofa** by selecting it in Move and dragging the circular handle.
Tap the handle for 90° or use Rotation and Apply changes for an exact angle.
For the sample sofa, tap **Find space** and **Place** after a blocked turn.
Use Rotation snap for free, 15°, 45° or 90° increments. Hold Shift for free drag.
New .kmi files use version 3 and need Interior Designer 0.15.0 or later.
Version 1 and 2 files still open. Version 1 defaults to zero rotation.

1. Select a piece in the room or scene list. Edit dimensions in metres or a finish,
   check the proposed INR total and choose **Apply changes**. Use **Inputs** for
   grouped edits. On small screens tap Design, Physics or Budget to expand the panel.
2. Drag a component from the tray onto clear floor. Drag furniture with **Move**
   to reposition it. Each valid drop snaps to 50 mm and creates one undo step.
   Tap a thumbnail for a preview, then use the arrows and **Place**. Clearance
   checks use box footprints. In Room, drag empty space to orbit or choose
   **Orbit** to rotate over furniture. Pan with Shift-drag or two fingers.
   Pinch, scroll or use **− / +** to zoom. **Fit** or **0** resets the view.
3. Select any furniture and open **Physics**. Choose a push direction in plan
   coordinates. The selected object slides against other fixed objects and
   room boundaries. **Apply position** accepts a clear result as one undoable
   edit. **Reset pose** discards it. Select another object in the viewport
   or through the target card. Cabinets also offer door and drawer tests.
   Choose **Room door** from the card for the entry swing. Set mass, push
   force and cabinet payload per item. Default values are illustrative.
4. In **Budget**, set panel waste, sheet purchase, target, labor, delivery, tax
   and local rates. Compare materials, export the CSV or print your estimate.
   Default rates are illustrative. Decorative staging is excluded.
5. **Save** downloads a versioned .kmi design. **Open** validates the file in
   this browser. Use Apps to switch, create another instance or close the add-in.

## KerfMesh Viewer · 0.4.2 inspection pilot

See [the 35-epic register and release checks](EPICS.md) for tested capabilities, remaining scope and acceptance criteria.

After building, open dist/index.html in a modern browser. WebGL 2 is preferred. If WebGL 2 is unavailable, the viewer uses Canvas 2D with a CPU depth buffer and flat shading. The footer shows which renderer is running. Large files and high zoom levels can be slow in CPU mode. The mesh demo runs offline. STEP requires the complete dist directory served over HTTPS or localhost.

## Check file compatibility

Choose **Formats** in the footer or search Commands for **File formats and
import report**. [Open the format guide](https://kerfmesh.ideallily8192.chatgpt.site/?guide=formats)
and enter an extension, format name or filename such as drive.SLDASM.

| Guide 1.0 | How to open |
|---|---|
| KerfMesh v1–3 | Open one trusted .km or .kerfmesh project |
| STEP Part 21 | Open a self-contained .step or .stp in the hosted viewer and confirm the engine download |
| STL and OBJ | Choose the source units. Include referenced OBJ materials and textures or choose Geometry only |
| Static glTF 2.0 and GLB 2.0 | Select the glTF with its local companions or a self-contained GLB |
| SOLIDWORKS, Inventor, CATIA and other native assemblies | Ask the designer to resolve linked parts and export STEP, or use an external licensed translator |
| IGES and Parasolid | Request STEP for CAD geometry or a static GLB for mesh review |
| CAD drawings | Request a 3D model for this viewer |

The **Import report** shows the loaded source, units policy, companions,
part and group counts, triangle count, appearances and available preview
warnings. A failed attempt appears separately under **Details**. The
previous document stays open. Mesh measurements are approximate. Check
a known dimension, part count and placement against the original. The
guide cannot verify proprietary versions or read their assembly references.

## Save dimensions and export a report

1. In **Measure** (Shift+M), pick two features. For a repeatable example,
   choose **Part** and select two parts in Structure.
2. Choose **Save**, enter a title and note, and optionally set both a
   nominal distance and a symmetric tolerance in mm. Choose **Add dimension**.
3. Measure another pair. Choose **Clear** to clear just the active reading,
   then **Saved** to edit, hide or remove individual labels and undo changes.
   You can also reach **All dimensions** from the Save dialog.
4. Choose **Export CSV** for a combined report. It includes hidden rows.
   **Save JSON** keeps the list for reopening. Load the same model and use
   **Saved → Open JSON** to append those recorded measurements.

Choose **Save project as** to keep the source model and saved dimensions
together. For a different model revision, export **Save JSON** first. Files are limited to 1 MiB and 100 readings
per model. Geometry changes can prevent reopening. Recorded values are
snapshots. Check critical readings in the original model. The tolerance
comparison uses mm even with inch display. **At limit** means the absolute
margin is below 0.0005 mm. Display precision cannot improve mesh accuracy.

## Review and recover dimensions

In **Measure → Saved**, search by part, title, note, feature or source
(STEP or mesh). Filter by limit result or hidden labels. Exports keep
the complete list. Deviation is the measured value minus nominal.
Margin is the tolerance minus absolute deviation. A negative margin
indicates an overrun before display rounding. When a CAD gap is within
the solver tolerance of a limit, verify it in the source model.

**Local recovery → Enable autosave** keeps the last nonempty list in
this browser while this document is open. This includes notes and hidden
labels. Reopen matching geometry, then choose **Restore list**. Undo
reverses the replacement. **Stop autosave** retains the copy until you
choose **Delete local copy** or clear browser data. On shared devices,
consider who can access the copy. Keep a project or JSON file separately.
Recovery excludes the model and other project settings.

## Inspect STEP parts and mass

Open **CAD properties → Component placement** for the origin and local
axis directions in world coordinates when a rigid placement is available.
Enter a material name and density in kg/m³. In **Material library**,
save up to 100 presets on this browser. Use one for the current part
or for included solids in **Assembly mass**. Check the draft and choose
**Apply**. Removing a preset leaves existing assignments intact.

Expand **Inertia & gravity** for principal moments through the center
of mass and their directions. Repeated moments have no unique axis.
**Assembly mass → Export parts CSV** lists each included occurrence
separately with its path, material, SI values and missing inputs. Check
the chosen scope and preview warnings before using totals.

## Repair native CAD measurements

For the STEP viewer, use **CAD face** to save a trimmed face area, a
cylinder or sphere radius or diameter, a minimum gap, or a supported
plane or axis angle. Save the dimensions JSON before opening a revision.

1. Open the revised STEP file. In **Measure**, clear any live picks and go
   to **Saved → Open JSON**. Select the previous dimensions file.
2. When the geometry differs, choose **Remeasure**. For older CAD
   snapshots choose **Review CAD readings**. Inspect each suggested match.
3. For a missing match use **Repair**. To correct a suggestion use **Pick
   again**. For an already saved reading use **Repair CAD** in Saved.
   Pick one full face for a property or two different faces for a gap or
   angle. Match the original angle type and choose **Review**.
4. Check the part, face, original and new readings and limit result.
   Tick **Include** and use **Add selected** or **Replace saved dimension**.
   Undo restores the prior list. Save a new JSON file to keep the result.

Look for **Linked CAD faces** in Saved. The viewer can suggest matches
for planes, cylinders and spheres on uniquely named STEP assembly paths.
It checks the face count and position within the part before querying the
current CAD kernel. Names and bounds can coincide after a design change.
New STEP readings use the component coordinate system when available.
A rotated component can still match if the local bounds and counts of
edges per boundary loop agree. Two different features can pass these
checks. Verify every suggestion. Renamed or ambiguous parts, partial
previews and parts over 100,000 triangles may need manual picks.

For multiple readings, filter by **Changed**, **Outside** or **Unresolved**.
Changed counts differences of at least 0.0005 mm, mm² or degrees. A row
can be both changed and outside its limits. Filtering retains selections
even when hidden. Return to **All** to check your choices before adding.

**Revision CSV** downloads the entire comparison before acceptance. It
includes unresolved rows and reasons, old and new results, signed change
in mm, mm² or degrees, and which rows are ticked. Selecting a row does
not commit it. Choose **Add selected** to update the saved list.

Face identifiers are local to the open model. The active kernel must
match the recorded kernel and version. The viewer queries the new faces
again on review. The distance solver tolerance in metres is separate from
the design limits, including degree limits on angles. A larger solver
tolerance triggers a warning. Face properties have no solver tolerance.
Recheck critical dimensions in the design model.

## Remeasure a revised mesh

1. In **Measure**, save a single mesh measurement or a distance or angle
   between two mesh features. Choose **Clear → Saved** and look for
   **Linked mesh feature** or **Linked mesh pair**.
2. Choose **Save JSON** before leaving the original model. Keep that file
   as the record of the previous revision.
3. Load the revised model at the intended scale. Choose **Measure → Saved
   → Open JSON** and select the previous file.
4. On a geometry change, choose **Remeasure**. Check the original and
   current parts and values. If a link failed, choose **Repair**. If a
   proposed match looks wrong, choose **Pick again**.
5. Pick the replacement feature on the full mesh. For pairs, pick both
   features in A then B order. Switch **Snap to** between picks if the
   types differ. Choose the original distance method. **Back to review**
   or Escape cancels the pick and keeps your previous proposal.
6. Choose **Review** and compare the recorded and current readings and
   limit status. Every replacement starts unchecked. Tick **Include** for
   each result to keep, then **Add selected**. Undo removes the whole
   addition. Save a new JSON file to keep the updated references.

Geometry changes never import old markers automatically. Matching models
restore the recorded list normally. Automatic matching requires the same
part ID, name, assembly path, ordered mesh connectivity and corresponding
boundary. Check the feature before accepting, especially on symmetric
parts where a different edit could produce identical connectivity.
Mesh readings remain estimates.

Links support unsectioned mesh picks on parts up to 100,000 triangles
and outlines up to 2,048 segments per feature. Both picks must qualify.
For pairs the viewer preserves the method, including **⊥ to A**, **⊥ to B**
and **⊥ both**. It rebuilds the offset, diagonal and extension flag. A
missing reference or unavailable projection leaves that reading unchecked
and unavailable for import. Save angles separately from distances.

Sectioned mesh picks and older mesh files without references remain
snapshots and need new measurements on a changed model.
Manual mesh repair requires a linked mesh dimension and v49 or later.
Linked pairs require v48 or later to read.

## Save a single feature

Choose **Measure**, set **Snap to**, then pick one feature and choose
**Save**. Pick a second feature instead to continue measuring a pair.

| Snap to | What you can save |
| --- | --- |
| Edge or Midpoint | Length of the selected mesh boundary segment |
| Circle | Radius or diameter of a fitted closed rim. Pick the flat face near the rim. |
| Face or Mesh face | Area of the connected flat mesh patch |
| CAD face | Trimmed face area, plus radius or diameter for a cylinder or sphere when reported by the kernel |

Sections clip mesh lengths and areas. A section that splits a rim prevents
a circle fit. CAD area uses the complete trimmed face. A radial line shows
the supporting circle, which can extend beyond the visible face.

Use mm for length limits and mm² for area limits, even with inch display.
**Clear** removes active picks. Open **Saved → Save JSON** before leaving.
Reopen the same model at the same scale and use **Saved → Open JSON**.
Files with single features require v46 or later. CSV has separate area
columns. Matching models restore the recorded values. For revisions use the mesh review above.

## Save perpendicular triangles and angles

In **Measure**, use **Edge** and pick two edges. Select **⊥ to A**,
**⊥ to B** or **⊥ both** when available, then **Save → Distance**.
The viewer keeps the perpendicular, offset and diagonal. Clear the active
reading to see the saved diagram alone. A square marks the right angle
when the view has room. Rotate the model if the triangle looks flat.

Choose **Save → Angle** for a separate angular annotation when the pair
has directional references. This includes mesh edges and planar faces
and supported CAD planes and cylinder axes. Enter angle limits in degrees,
even when lengths display in inches. The angle is unsigned from 0° to 90°.
The arc illustrates the directions at the midpoint between the witnesses.
Use the numeric reading for the actual 3D angle.

**Saved → Save JSON** writes version 7 for local STEP links, version 6 for older world-frame STEP links, version 5 for linked mesh pairs, version 4 for single-feature links, version 3 for unlinked single features and version 2 for unlinked pairs alone. Older files reopen with their
recorded lengths but cannot reconstruct the missing triangle corner.
Use **Export CSV** to compare angular and linear checks in separate columns.

## Review a dimension and clearance

[Open the roller inspection](https://kerfmesh.ideallily8192.chatgpt.site/?demo=review)
or run **Try roller inspection** from Commands on the drive sample.

1. Select **Isolate pair**, then **Section Z** to see Rollers 5 and 6.
2. Select **Check dimensions & gap**. The example checks Roller 5 along Z
   against 200 ± 0.1 mm. The 8.000 mm gap exceeds the example minimum
   of 7.5 mm by 0.500 mm. End the section to see the closest points.
3. Set the minimum to 9 mm and check again. The gap falls short by
   1.000 mm. Choose **Save inspection JSON** before restoring visibility.

For your model, show at least two parts and choose **Review** beside
Structure or press **Shift+Q**. Enter the drawing revision if known,
choose two occurrences, and set the world axis and limits in mm.
The report includes the elapsed time since opening the panel, source and
view revisions, thresholds, and closest points in metres.

Checks use the complete display meshes even when sectioned or loaded
from STEP. The pair can contain up to 100,000 triangles in total.
**At limit** means the margin rounds to zero at three decimals.
Mesh accuracy is unknown and separated surfaces can enclose one another.
Verify critical dimensions and interference in the source CAD model.

## Send a review to another KerfMesh user

1. Open the model and choose **Review** (Shift+Q). Enter the revision
   from the drawing or source system. In the
   [roller example](https://kerfmesh.ideallily8192.chatgpt.site/?demo=review)
   the example revision is A.
2. Choose the pair, set the limits and select **Check dimensions & gap**.
   Position the camera and optionally isolate the pair and section it.
   If you change visibility, run the check again.
3. Under **Review handoff**, write a comment for the pair and choose
   **Save review package**. Send `KerfMesh.kmreview.json` to a reviewer
   who has the same model and companions. The model stays separate.
4. The recipient opens their model, chooses **Review**, enters their
   source revision and selects **Open review package**. The viewer checks
   the revision, part references and geometry, remeasures the pair, then
   restores the camera, visibility, section, comment and limits.

A stale review leaves the current view in place. Confirm the revision,
import units and model files with the sender. A new export can change
triangle order even if the design looks identical. For a different
revision, repeat the inspection and save a new package.

Each package holds one view and comment, with a 1 MiB file limit.
Use a trusted source and verify limits against the drawing. A package is
editable JSON and includes IDs, measurements and the comment. The geometry
check detects model changes and cannot authenticate a sender. Everything
runs locally. Hosted links and shared comment threads remain future work.

## Check large assembly performance

Open a 500-part assembly with [100,000 triangles](https://kerfmesh.ideallily8192.chatgpt.site/?demo=assembly)
or [1 million triangles](https://kerfmesh.ideallily8192.chatgpt.site/?demo=assembly&detail=high).
From the built-in drive sample, search **Commands** for **Try 500 parts**.
Each example generates 20 trays of 25 spacers locally. The larger example
can be slow on a phone or with CPU rendering.

For large glTF and GLB files, the loading window sketches the bounds of
decoded parts and shows the triangle count. The sketch is approximate
and unavailable for inspection. **Cancel** while loading to keep the
previous document. Full file validation still runs before replacement.

In CPU mode, **Fast navigation** reduces small repeated parts temporarily
during orbit, pan and zoom. The **Navigation preview** badge identifies
simplified frames. Pause to see full geometry. Selection, measurements,
cuts and close-ups retain full detail. For eligible models, switch this
off or back on under **Formats → Import report**. The setting lasts until
the viewer closes. **Reduced draws** counts frames that used a preview.

Orbit or zoom, then select **Formats → Import report** or search Commands
for **Viewport performance**. Reopen the report to refresh the snapshot.
It shows time from opening the model through the first draw, vertex buffer
storage and the median and 95th percentile for up to 60 recent draws.
Idle time is excluded. WebGL records CPU submission only. Vertex buffers
are one component of memory use.

With **Shaded** and WebGL, the viewer can draw matching glTF or GLB
copies together. Select a spacer to highlight it independently. Hide or
isolate it as usual. **Repeated parts** includes hidden copies. **Instanced
parts** counts visible copies grouped for drawing. **WebGL draw calls**
reports the last shaded frame. Section cuts, other display modes and
transparent blends use individual meshes. Mesh measurements still use
each occurrence's full geometry. This optimization works with ordinary
repeated glTF nodes. Expand EXT_mesh_gpu_instancing before export.

Run `node --expose-gc --import tsx examples/instance-benchmark.ts`
to compare scene preparation with and without batching. The script
does not require a GPU or measure GPU rendering.

For a repeatable software rendering check on Node 24, run
`node --expose-gc --import tsx examples/assembly-benchmark.ts`.
It also checks that the 10 million triangle stress case is rejected.
See [the benchmark record](PROGRESS.md) for hardware, results and limits.

## Change the display mode

Use **Display mode** next to **Camera view**, or search **Commands**.
The cube menu collapses to an icon on narrow screens. Workspace layout
lets you move or hide it.

| Display mode | Shortcut | What you see |
|---|---|---|
| [Shaded](https://kerfmesh.ideallily8192.chatgpt.site/) | Shift+D | Solid surfaces with their current material settings |
| [Shaded with edges](https://kerfmesh.ideallily8192.chatgpt.site/?display=edges) | Shift+E | Thin outlines at open boundaries and sharp folds, without flat diagonals |
| [Hidden lines removed](https://kerfmesh.ideallily8192.chatgpt.site/?display=hlr) | Shift+R | Solid outlines on plain faces, including silhouettes and section cuts |
| [Hidden lines visible](https://kerfmesh.ideallily8192.chatgpt.site/?display=hlv) | Shift+T | The same view with lighter dashes behind visible faces |
| [Wireframe](https://kerfmesh.ideallily8192.chatgpt.site/?display=wireframe) | Shift+W | Front and rear mesh lines with lighter triangulation |

A mode change keeps the camera, section, selection, hidden parts and
measurements. Even in Wireframe, a click picks the nearest retained surface.
Hide the foreground part to pick through it. Open another model to start
in Shaded. Display edges come from the mesh and can differ from native CAD
curves. Both hidden-line modes treat partially transparent surfaces as
solid. Fully transparent and masked areas follow the active material
settings. Use Shaded to inspect the actual transparency.

## Open a multipart glTF assembly

Choose **Open file** and select one `.gltf` with its binary buffers and
referenced PNG or JPEG images. File order does not matter. You can also
select the `.gltf` alone and use **Add files** to supply missing names in
batches. Cancel leaves the current model open. Match names exactly,
including case. Files in subfolders must have unique basenames. KerfMesh
reads only selected files and embedded data. Remote links, parent paths,
unrelated files and ambiguous names are rejected.

[Open the roller conveyor](https://kerfmesh.ideallily8192.chatgpt.site/?demo=gltf)
or start from the Drive assembly and choose **Commands → Try roller conveyor
(glTF) → Use sample files** to see the missing-file prompt. Two buffers
provide 19 parts. Check the 480 mm rail, hide one roller and choose
**Save project as**. The resulting `.km` contains the original JSON and
both buffers. Reopen it directly to restore visibility on a current build.

The Viewer reads the default scene of glTF 2.0 in metres. It accepts
dense floating-point positions, optional unsigned indices and triangle
lists. Limits are 25 MiB combined, 64 companion files, 500 parts and one
million triangles after expanding repeated placements. Use uncompressed
geometry without required extensions, skins or sparse accessors.
Treat a saved project as containing every selected source file.

## Test the stitching pen

[Open the mobile force study](https://kerfmesh.com/?demo=stitching-pen&study=physics).
Select **Press once** or **Run 6**. In **Drive**, the wheel receives torque.
Two cam followers drive the needle pins. Under **Test failures**, try
**Lock wheel**, **Remove link A**, **Low torque** and **Block slide**.
Open **Estimates** for travel, torque and grip readings. Tap **1× Speed** to inspect the stroke
at quarter speed. **Pickup** follows the jaws through the cutaway. **Below**
shows the handoff and **Seam** shows the stitches. In **Test failures**, try
**Sticky thread** to see the second press stall with the first loop open. **Estimates** shows
the calculated margins and [model assumptions](src/sdk/SPEC.md#filament-and-stitch-study).
The study guides the loop through an assumed path. A physical prototype
must still demonstrate that each new loop secures the previous one.

## Preview an imported animation

[Play the original concept clip](https://kerfmesh.com/?demo=stitching-pen&study=clip) for a
10-second thread handoff and reload cycle. Only the pen demo routes request the
4.4 MB example. It loops in Detail view. Tap **Play** if your device
prefers reduced motion. The model shows the proposed sequence, with no
physical validation of thread grip or tension.

Open an animated GLB or select a glTF file with its local companions. The
Viewer opens the first clip paused. Press **Play**, turn on **Loop** for
repeated cycles or drag the time slider. **Detail** focuses on flexible
parts when the file includes shape changes. **Full model** fits the assembly.
**Close** returns to inspection at the original rest geometry. Hide parts in
the tree and reopen **Animation** to study the remaining mechanism.

The [SDK](src/sdk/SPEC.md#imported-motion) plays authored translations,
rotations, scales and position morphs. The preview does not calculate
contact, thread tension or material strength. Saving a mesh project keeps
the original source tracks. Playback time and camera are temporary.
For trusted Blender sources, use the [local export tool](tools/blender/README.md)
to bake supported shapes and transforms into a GLB first.

## Inspect imported colors and textures

The [conveyor](https://kerfmesh.ideallily8192.chatgpt.site/?demo=gltf)
has an ocean-blue frame and a PNG texture with amber bands on each roller.
Select **Roller 5** to see **Banded steel · Texture**. Selection temporarily
highlights the part. Use **Source colors** at the bottom of the viewport or
in **Commands** to switch between imported appearance and neutral shading.
Opening a model restores source colors. The switch changes the display only.
The project retains the original files and rebuilds the appearance on open.

[Open the guarded conveyor](https://kerfmesh.ideallily8192.chatgpt.site/?demo=materials)
or choose **Commands → Try guarded conveyor** from the sample assembly.
Select **Guard window** and expand **Clear blue** to see its source values.
Toggle **Source colors** for neutral, opaque inspection. Selecting a part
temporarily highlights it as a solid. Clear selection to see its finish.

Static glTF and GLB support opaque, masked and blended surfaces, base
color and metallic and roughness factors, and PNG or JPEG textures for
these inputs. GLB images must use embedded buffer views. Texture decoding
requires worker support for ImageBitmap and OffscreenCanvas. Use baked UVs,
up to 64 decoded images, dimensions up to 4096 pixels per side and at most
8,388,608 pixels across the set including distinct sampler variants.
The CPU renderer uses nearest sampling. WebGL uses filtered mipmaps.
Lighting affects displayed color. The CPU estimates highlights. Overlapping
transparent parts may sort incorrectly when they intersect. This viewer
does not simulate refraction or apply vertex colors or normal maps.
A material name or tint conveys no validated engineering properties.

## Inspect a Wavefront OBJ

[Open the textured bench vise](https://kerfmesh.ideallily8192.chatgpt.site/?demo=mtl)
or choose **Commands → Try bench vise (OBJ, mm)** and select **mm**.
Select **Fixed insert** and expand **Grip stripes** to check the 32 × 32
texture. The **Base plate** is 100 mm wide. Toggle **Source colors** to
compare the neutral view.

Choose **Open file** and select one OBJ with its MTL libraries and
referenced PNG or JPEG diffuse textures in any order. You can also open
the OBJ alone and add the named files when prompted. Choose the source
units once (mm, cm, m or in). Check a known dimension before measuring.
Use **Geometry only** to skip all materials, for example when the exporter
included an absolute path. Cancel keeps the current model open.

The reader supports UTF-8 polygon meshes, RGB `Kd`, opacity (`d` or
`Tr`) and `map_Kd` with optional `-clamp on` or `-clamp off`. Bake UV
transforms before export. Match local filenames exactly. Keep basenames
unique and avoid parent paths. Projects retain the original OBJ and
included companions. Earlier geometry-only projects reopen without prompts.

Each nonempty object or group block becomes a selectable part per material.
Limits are 25 MiB combined, 64 companions, 500 parts, one million vertices
and one million triangles. Triangulate non-planar faces and faces with
more than 128 corners before export. Vertex colors, imported shading
normals, bump maps and specular maps are ignored.

## Save and reopen a KerfMesh project

1. Open a STEP, OBJ, STL, glTF or GLB file, or choose **STEP → Try STEP sample**. For
   STEP, edit a material and density from the information button on any part.
2. Use **Apply & save as** in the inspector, or **Apply** and then the
   **Save project as** button beside Open file. The keyboard shortcut is
   **Ctrl+S** or **⌘S**. You can save a partly assigned assembly.
3. Name the project and choose **Choose location** if available. **Download**
   uses the browser's download settings. On devices supporting file sharing,
   **Share** can send the file to a selected app when a picker is unavailable.
4. Use **Open file** to select the resulting `.km` file, then confirm
   **Open project**. You only need the project file. STEP still requires
   access to the hosted reader.

Older `.kerfmesh` projects still open. If your device changed the extension
or appended `.zip`, select the original download directly in **Open file**.
No extraction or renaming is required. Use **Save project as** to create
a `.km` copy. A JSON report alone cannot restore a model.

The project includes the full original file, even hidden parts, plus scale,
visibility, material assignments, gravity, saved dimensions with notes
and hidden labels, and any applied motion study. Treat it as confidential if
the source model is confidential. Save As creates a portable ZIP-based
project and does not modify the source CAD. Cancelling the destination
leaves applied edits in memory. Reports are optional exports. Reopening
recalculates mass, weight and inertia from the embedded geometry and inputs.
The generated Drive assembly has no source file. View angle, selections,
unsaved picks, pending review proposals, section cuts, undo history and UI
preferences are outside the project. A project with saved dimensions uses
format v4 and requires viewer v51 or later. The whole project manifest
must fit within 1 MiB. A geometry mismatch stops restoration before the
current document is replaced. Save changes before replacing a document or reloading.

## Preview joint motion

### Check the three-gear example in a browser

Open [the gear train](https://kerfmesh.ideallily8192.chatgpt.site/?demo=gears)
or open **Motion → Try 3 gears** on the initial Drive assembly. The example
opens a bundled project locally. On a phone, the circular arrow at the
right end of the floating toolbar opens Motion.

1. The 20-tooth input starts at **90°**. The 40-tooth idler reads **−45°**
   and the 24-tooth output reads **75°**.
2. Tap the triangular play button or drag the slider. Pause and enter **180°**.
   The two followers should now read **−90°** and **150°**.
3. Choose **Apply motion** and then the save icon. Download **Gear train.km**.
   Reopen it using **Open file → Open project → Motion** to verify the three
   angles. The assembly opens at rest until you enter Motion.

### Set up your own assembly

1. Select a part and open **Motion** from the viewport toolbar or press
   **Shift+J**. The driver rotates about X, Y or Z through the center of
   its displayed bounds. For an exact STEP shaft axis, pick the cylindrical
   wall in CAD measurement mode and choose **CAD properties → Use cylinder
   as joint axis**.
2. Enter **90°** and choose a second part under **Follower**. With **20**
   input, **40** output and **Opposite** selected, the follower turns **−45°**
   on a parallel axis through its own bounds center. The solid marker
   tracks the driver and the dashed marker tracks the follower.
3. For a third part, scroll down and choose **+ Add follower**. Under
   **Driven by**, choose an earlier follower for a chain or the driver for a
   branch. Enter the input and output terms for that connection. Toggle
   **Opposite** to turn in the same direction. Add up to 12 followers and
   remove them from the end. Each part can occur only once in the study.
4. Drag the slider or press **Play**. **Slide** moves the driver along its
   axis in millimetres. **Reset** returns to zero. The other parts stay fixed.
5. **Apply motion** keeps one setup in memory and returns the viewer to
   the imported pose. **Cancel** discards the current edits. For imported
   files, use **Save project as** and reopen the `.km` file. Choose
   **Motion** again to preview the saved position. Show hidden participants
   first. Projects with multiple followers require viewer release 24 or later.
   One follower uses the release 23 format. Removing motion restores the original
   project format.

These are prescribed movements. The ratio is supplied by the user and
playback speed is illustrative. Motion has no force, contact or material failure solver.

### Turn collision detection on or off

Open **Joint motion** with at least two visible parts. **Collision detection**
starts **Off** each time. Turn it **On** to check the current pose after
each edit. Crossings take priority over touches and the smallest gap.
Pause to see the marker for a crossing or touch. Playback samples show
the position checked and may miss collisions between samples.

The automatic check compares visible pairs involving a moving part, up
to 12 pairs and 100,000 triangles. Use **Clearance** to check a specific
pair or range. This pauses playback and turns detection on for the
inspection. **Back to motion** restores your prior setting. Switching
**Off** cancels an active check, clears its marker and returns to the
edited position. The switch and readings stay out of saved projects.

### Check clearance at a specific position

1. Open the current [gear example](https://kerfmesh.ideallily8192.chatgpt.site/?demo=gears).
   Keep the **90°** position and tap **Clearance**. Playback pauses. The two
   linked pairs show mesh gaps of **0.319 mm** and **0.325 mm**. Choose a row
   to see the measured points and orbit to inspect them.
2. Choose **Pick pair** and compare the input and output directly. The distance
   is **76.324 mm**. Only the two selected surfaces enter this measurement.
3. Choose **Back to motion**. Scroll down to **Follower 2** and change
   **Output** from **24** to **25**. This changes the ratio while the actual
   gear still has 24 teeth. Tap **Clearance**. The idler and output should
   appear first with **Surfaces cross**. Restore **24** to undo the test.
4. For other assemblies, compare linked pairs or select any two visible parts.
   A single driver or a sliding joint starts in pair mode. Close the check
   before editing the pose. Save the setup with **Apply motion → Save project as**.
   Recheck after reopening. Results are temporary.

The example uses simplified teeth with extra flank spacing. Earlier project
files retain their original meshes. **Touch or overlap** indicates near-zero
separation without a confirmed transverse crossing. Even STEP uses the displayed
triangles here. Very small gaps may reflect tessellation error. A fully enclosed
part can have a positive surface gap, and another position can collide.
This check does not measure penetration depth or validate gear design.
Maximum 12 pairs, 100,000 combined triangles and 30 seconds per check.

### Scan a motion range

1. Open the [three gears](https://kerfmesh.ideallily8192.chatgpt.site/?demo=gears).
   Change **Follower 2 → Output** from **24** to **25** to introduce a ratio
   mismatch. Choose **Clearance → Motion range**.
2. Use **0°** to **90°** with **7** samples and press **Scan range**. The
   idler and output show their first sampled crossing at **30°**.
   Choose **Inspect first contact** to see the gears first touch near
   **26.206°**. Choose **Return to sample 3**, then move the slider back
   one position to **15°** to inspect the **0.130 mm** gap.
   The input and idler have a minimum sampled gap of **0.291 mm**.
3. Choose a pair to see its first crossing or closest observed position.
   Scrub through individual samples to move the model and witness markers.
   **Back to motion** restores your original position. Restore **24**
   and scan again to compare. Scans are temporary and leave saved files alone.
4. For a slider joint, use **Slide** in Motion and enter range endpoints
   in millimetres. To try this on the gears, choose the **X** axis and
   scan the input and idler from **0 to 20 mm** with **2** samples.
   **Inspect first contact** moves to the first estimated mesh touch anywhere
   along the slide. **Return to sample** restores the previous sample.
   A contact at the start can mean the surfaces already overlap.

Both endpoints count. Choose 2–61 samples within ±360° or ±100 mm.
Reverse the endpoints to inspect the opposite direction. The 30-second
deadline and input limits above also apply here. The number of distinct
selected mesh triangles times sample count cannot exceed 1,000,000.
Both rotation and slide scans check for first mesh contact along the full
path. Minimum gaps and crossings still refer to the samples. A touch may
occur without a crossing. For an unresolved result, try one pair or a
shorter range. The mesh can miss fully enclosed parts. Automatic playback
checks are sampled. Use a range scan to look between playback positions.

## Try STEP and B-Rep

Choose **STEP** on the Drive assembly, then **Try STEP sample**. To get a clear
view of the curved walls, choose **Views → Top** and tap the middle of each
cylinder. The minimum distance should read **B-Rep · 25.00 mm**. Details exports
the full precision result, endpoints and kernel tolerance. **Sample** returns
to the original assembly. Use **Open file** for a trusted .step or .stp file.

The optional preview downloads a verified reader from GitHub or UNPKG (about
23 MB) after confirmation. Your model stays local. Up to 25 MiB, 10,000 faces
and 1,000,000 display triangles are supported subject to memory and time limits.
**Reduced display detail** means the viewer retried with a coarser mesh.
**Incomplete STEP** reports how many faces could not be drawn after retrying.
These faces cannot be picked. Completely undrawn parts are omitted from the tree.
Do not rely on an incomplete preview for clearance or manufacturing decisions.
Both warnings are included in measurement JSON exports.
The STEP reader starts with 32 MiB of WASM memory and can grow to 512 MiB.
Complex files can exhaust memory even below 25 MiB, particularly on phones.
If a CAD memory error appears, try exporting just the parts you need or use a desktop browser.
Only **CAD face** uses native faces. Other snaps and cut views show mesh estimates.
IGES, imported colors and CAD editing remain pending. See [engine sources, limits and replacement](experiments/occt/PREVIEW.md).

### Compare STEP features

In **STEP → Try STEP sample**, choose **Views → Top**. Tap the curved side of
each cylinder in **CAD face** mode. The axis spacing is **37.00 mm** and
the axis angle is **0.00°**. The nearest faces are **25.00 mm** apart because
the two radii take up 5 mm and 7 mm. The line on the model still marks that
face gap. Open **Details** for diameters, radii, units, precision and JSON.

Face picks use the geometry reported by Open CASCADE. A cylinder provides
an axis, a sphere a center and a plane a normal. **Properties** shows the
geometry of a single picked face. When comparing two picks, angles use the
smaller unsigned angle (0–90°). Axis spacing uses infinite centerlines and
may lie beyond either part. Plane offsets require parallel references.
Sphere comparisons use center distances. A trimmed face can represent only
part of a cylinder or sphere. No cylinder is fitted to splines or triangles.

### Estimate assembly mass and center of gravity

Open **STEP → Try STEP sample**, then **Properties → Assembly mass** or
press **Shift+B**. Enter an optional material name and a positive density
in kg/m³ for each solid. Material names are labels. Enter measured or
supplier values for your own parts.

Try **7850** for the guide pin and choose **Use for all**. Both parts together
should read **36.50 g**. Change the roller to **2700**. With these example
inputs, the total is **20.64 g** and the world center in millimetres is
**(14.09, 4.83, 10.00)**. Return to **All parts** to include hidden parts.
**Visible only** includes the parts shown in Structure, even when the search
box filters their names. Section cuts have no effect on mass.

**Use for all** overwrites the draft assignment on every included solid,
including other pages. **Apply** keeps the assignments in this session until
the model is replaced or the page reloads. Cancel or Escape discards edits.
The part inspector and assembly panel share applied materials and gravity.
**Export mass JSON** exports the current calculation and its per-part inputs
in SI units, including scope, occurrence IDs, paths, kernel and warnings.

The calculation assumes uniform gravity and one uniform density per placed
solid. Repeated and overlapping parts count separately. Check for overlaps
before relying on the sum. An open sheet, unverified solid, or missing density
prevents a mass result for that scope. If parts are omitted from the preview,
only the explicitly visible subset can be evaluated.

### Inspect STEP properties

In **STEP → Try STEP sample**, choose **Views → Top**, tap the curved wall
of the left cylinder, then open **Properties** (calculator icon beside Section,
**Shift+G**, or **Commands → CAD properties**). The guide pin has a 5 mm
radius and 20 mm height. Its curved face is 628.32 mm², its total surface
area is 785.40 mm² and its volume is 1,570.80 mm³. Its center of mass is
at (0, 0, 10) mm assuming uniform density.

The dropdown lists current CAD picks and numbered parts, including nested
paths. Tap the **ⓘ** beside any internal STEP part in Structure to inspect it.
Two copies of the same component can have different assignments. The panel uses the full translated
part even in a section view. Part area is integrated on native geometry. Volume
and center require a single validated closed solid with a converged result.
Open sheets and multi-solid groups can report area alone. Use **mm** or **in**
for geometry display. For a mass estimate, enter a positive **Density** in
kg/m³. The guide pin at 7,850 kg/m³ should read 12.33 g and 0.1209 N at
standard gravity. Choose **Apply** to keep the changes for this occurrence.
A picked face uses the material of its entire part.

Expand **Inertia & gravity** to inspect six world-axis inertia entries about
the center of mass in kg·m². Pick a cylindrical face to also read the moment
about its axis. The guide pin reads about 1.5413 × 10⁻⁷ kg·m² along its cylinder
axis. Verify the chosen axis actually matches the intended shaft.
Gravity defaults to (0, −9.80665, 0) m/s². Choose **Earth · −Z** for a Z-up
model or set a custom vector. **Zero** removes gravitational weight while
preserving mass and inertia. Gravity applies across the model, including
hidden parts. Both exports reflect the current preview, even before Apply.

**Export properties JSON** preserves SI values, world coordinates, the loaded
occurrence path, session-local identifiers and any preview warning. Check
critical values independently in the source CAD application.

### Inspect a STEP assembly

In **Structure**, expand **Spacing assembly** and select **Guide pin**.
**Isolate** leaves one of two parts visible. Use **Undo** to bring back the
**Roller**. Turn **Measure** off to select a part by tapping its geometry.
Search by part or subassembly name. Hiding a measured part clears its reading.
The measurement JSON includes each endpoint's session-local part and face IDs.

This preview supports nested product occurrences in common Part 21 files.
The tree accepts up to 1,000 nodes and 32 levels. Each leaf can contain multiple
solids. Unsupported labels or incomplete matches can yield generic solid names,
a group of remaining surfaces, or a single combined model. The tree describes
the translated geometry only. Check critical dimensions and completeness in the
source CAD application.

[Existing hosted Viewer preview](https://kerfmesh.ideallily8192.chatgpt.site)

## Switch workspaces

Choose **2D Drawing** in the header (**2D** on a phone). Select the centres of A and C on the sample plate, or use the letter buttons. The distance is 134.16 mm with ΔX +120.00 and ΔY −60.00 mm. Switch to inches to see 5.282 in. A third selection starts another pair. Escape clears it. Toggle Dimensions for the outline and bore callouts. Zoom with the wheel or buttons, drag to pan while enlarged, and choose Fit to reset.

**3D Viewer** returns to the open model with the camera and current reading intact. Both sessions stay in memory until reload. The 2D plate is a fixed sample, independent of the loaded model. File import, generated drawings and editing in 2D are future work. The hosted preview may run an earlier build.

## Find a command

Choose **Commands** (magnifier on compact screens) or press **Ctrl+K** or **⌘K** outside a text field. Search by name, group or keyword. For example, try “ruler” or “clipping”. Arrow keys skip unavailable actions. Enter runs the highlighted command. Escape closes the palette without changing the active tool. Disabled rows explain what is missing.

| Shortcut | 3D Viewer | 2D Drawing |
| --- | --- | --- |
| Shift+F | Fit visible geometry | Fit drawing |
| Shift+L | Workspace layout | — |
| Shift+P | Toggle structure | Toggle hole inspector |
| Shift+M / Shift+S | Measure / Section | — |
| Shift+H / Shift+I / Shift+A | Hide / Isolate / Show all | — |
| Shift+B | Assembly mass (STEP) | — |
| Shift+G | CAD properties (STEP) | — |
| Shift+V | Visibility & history | — |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo visibility | — |
| Shift+D | — | Toggle dimensions |

On macOS, use Command in place of Ctrl. Shortcuts leave inputs, selectors, text editing and modal dialogs alone. In Drawing, select two holes and search for **Reverse hole order**. Swapping A and C reverses the signed offsets and preserves the 134.16 mm centre distance.

## Arrange the 3D Viewer

Use the eye beside a part to hide it or bring it back. **Undo** and **Redo**
include these changes. The moon or sun switches the working surface in both
apps. On larger views the right-hand rail returns to the isometric view,
zooms in and out and toggles the dotted backdrop. Use pinch zoom and the
Views menu on phones. The corner axes rotate with the model. The grid is a
screen guide and has no measurement scale. The sample gear has a turned
metal finish in WebGL. This display effect does not set a material or density.

Open **Layout** next to Commands, or press **Shift+L**. On a phone, tap the split rectangle beside the magnifier. Choose a side for Structure, tick the tools you want and move them with the arrows. For example, enable **Visibility & history** to put the revision control on the toolbar. Choose **Apply** to keep the changes or **Cancel** to discard them. Hidden commands remain searchable. **CAD properties** only appears on the toolbar for STEP models.

Drag the divider or focus it and use arrow keys. Home and End go to the smallest and largest allowed sizes. Double-click the divider to restore automatic sizing. Side-by-side and stacked workspaces remember their own panel edge and size. Preferences stay in this browser when local storage is available. **Reset defaults** followed by **Apply** restores both layouts and the toolbar.

## Change several parts together

Open **Visibility & history** with **Shift+V** or the clock and revision number in the Viewer footer. In the Drive assembly, filter for **Hub**, choose **Hide matches** and **Apply (2)**. Four of six parts remain visible. **Undo** brings both parts back. You can also check individual parts, clear the filter to review a draft, reset it or close the panel to discard it.

In the panel, **History** lets you return to any retained visibility state. Redo remains available until you make a different edit. The footer revision increases even on undo or restore. The history keeps up to 50 changes in memory. A failed or cancelled import preserves this history. Opening a model successfully, reloading the sample or refreshing the page starts a fresh history.

## Try the inspection workflow

1. Click the gear or choose it in Structure. Try Isolate, Undo and Redo. Fit recentres visible parts at your current angle. Click a cube face or use Views to switch to one of six standard views or return to Isometric. Use Search parts to filter the structure without hiding geometry.
2. Choose Show all and drag Explode. This motion is scripted for the built-in sample. Drag the viewport to orbit, use a wheel or pinch to zoom and right drag or use two fingers to pan.
3. Run `node --import tsx examples/export.ts` after installing dependencies, then open examples/Drive.glb to exercise the worker. Expect six mesh groups and 65,312 triangles. The imported model has no scripted movement. Select Sample to return.
4. Open a trusted ASCII or binary STL. Choose its original units. Bounds report the world-axis bounding box in millimetres. They include bevels and are neither point measurements nor validated manufacturing dimensions.

## Inspect a mesh

- Choose **Measure** (ruler icon on phones), then tap two visible surfaces. The result is the straight-line distance through 3D space in millimetres. Orbit, pan or zoom to place the second point. The next tap begins a fresh pair. Clear removes the reading.
- **Surface** uses the ray hit. **Vertex** selects the nearest retained corner of the specific triangle hit, by 3D distance. A large triangle can snap far from your pointer. The default display uses two decimal places. Accuracy depends on the mesh, the chosen STL or OBJ units and point placement. Validate manufacturing dimensions in the source CAD system.
- **Face** selects the connected, nearly coplanar triangles containing your pick. **Edge** picks the nearest boundary segment of that patch. Tap near the intended edge. Dashed outlines identify the selected geometry. Internal triangulation diagonals are excluded on a joined flat patch.
- **Part** lets you select two different visible parts on the canvas or in Structure. Try the sample spur gear and drive sleeve for a gap of about 8.29 mm. The result is the minimum between mesh surfaces. Intersecting surfaces give zero. Enclosure can still give a positive gap, so this tool cannot determine interference or penetration depth.
- You can change the selector between picks, for example from Vertex to Face. The solid dimension line connects the closest locations on the finite features. Two edges or two faces also show the smaller unsigned angle (0–90°) between directions or normals. A zero angle can describe parallel or antiparallel features.
- **Midpoint** snaps to the centre of a retained boundary segment. **Circle** fits a centre to the closest closed rim on a flat face. Tap just outside a hole on the flat material. Select two circles for centre spacing. For example, opposite holes in the sample gear are 130 mm apart with 32 mm rim diameters. A bevel can change the rim diameter relative to the bore.
- Use **Section** to move a single X, Y or Z plane through the assembled model. The slider shows its world coordinate in millimetres. Flip reverses the visible side. You can measure through the opening. Choose **Open**, **Solid**, **Hatch** (default) or **Cross-hatch** from **Fill**. [Try a cross-hatched cut](https://kerfmesh.ideallily8192.chatgpt.site/?section=cross). The fill is a display aid. Picks pass through it to the retained mesh. The source geometry, bounds and triangle counts stay unchanged.
- **Capped** counts visible parts with a filled section. **Open** identifies parts with an open or ambiguous boundary. **Skipped** covers a processing limit, a transparent or masked material, or a temporary pose. Wireframe hides fill. Caps are mesh estimates. Very thin features, overlapping shells and self-intersections may give incomplete or misleading contours. Use Open to inspect the underlying cut.
- Either inspection tool returns the sample to its assembled position. Changing the cut, hiding a measured part or loading a new file clears the reading. Toggle a tool again to close it. Escape closes Measure first.
- Expand or collapse GLB, glTF or OBJ groups in Structure. Search reveals matching paths and restores the prior fold state when cleared. The sample contains Transmission, Hub and Mounting groups.

## Perpendicular distances

Select two features, then switch methods without picking again. **Minimum** connects the nearest finite locations. **⊥ to A** projects the anchor of B onto the reference for A. **⊥ to B** reverses this. The solid line and endpoints follow the selected method. A dashed guide joins the picked reference to the foot where applicable. An **On extension** warning means the foot falls outside the finite edge, face or picked triangle. A projected distance can be zero even when features are separated.

| Feature | Anchor | Perpendicular reference |
| --- | --- | --- |
| Edge or midpoint | Closest point to tap or segment midpoint | Infinite edge line |
| Face | Tap | Plane of connected flat patch |
| Surface or vertex | Tap or snapped corner | Plane of the triangle tapped, through anchor |
| Circle | Fitted centre | Plane of the rim |
| Part | Tap, or surface nearest the bounding box centre for tree picks | Closest perpendicular foot inside a retained triangle, if one exists |

**⊥ both** connects two supporting edge lines at right angles, including skew lines. Parallel lines use the first anchor. Line-to-plane angles use 0° for parallel and 90° for perpendicular.

A perpendicular reading draws a right triangle on the model. The solid side is the perpendicular, short dashes mark the base offset and long dashes mark the diagonal. The right-angle symbol follows the 3D plane during orbit. All three lengths remain visible in the panel if a side is too short or nearly edge-on for a label. With a zero leg the triangle collapses to a line.

For **⊥ to A** the base runs from the foot to A’s anchor. **⊥ to B** uses B’s anchor. A whole part can span several planes, so its anchor is projected onto the plane of the receiving facet. **⊥ both** uses the larger of the two offsets along the edge lines. In these last two cases the diagonal can differ from the original pick-to-pick distance.

**Details** gives signed world offsets from the displayed endpoint A to B, original anchors, and applicable edge lengths, retained areas, radii, diameters and fit errors. Select millimetres or inches and one to five decimals. **Save JSON** exports a local record of this reading, including full precision distances in mm and feature data in metres and square metres. More decimals do not increase accuracy.

**Mesh estimate** means the reading comes from triangles. The exported `provenance` field records `source: "mesh"`, `accuracy: "approximate"` and `toleranceMetres: null`. Null means the original surface error is unknown. Display units and rounding do not change this information.

### B-Rep SDK preview

The hosted Viewer includes an optional STEP reader. The [OCCT experiment](experiments/occt/README.md) tests synthetic STEP solids in a separate browser worker. The example below assumes an application supplies a `BRepKernel` and a STEP buffer. See `tests/kernel.test.ts` for a runnable test fixture with a 25 mm gap.

```ts
import { BRepSession, type BRepKernel } from './src/sdk/kernel'

async function measure(kernel: BRepKernel, bytes: ArrayBuffer, signal: AbortSignal) {
  const session = new BRepSession(kernel)
  try {
    await session.open('step', bytes, signal)
    const [first, second] = session.parts
    if (!first || !second) return
    const a = session.face(first.id, 0)
    const b = session.face(second.id, 0)
    if (a && b) return await session.minimum(a, b, signal)
  } finally {
    session.dispose()
  }
}
```

This measures the two faces under triangle zero of each instance. Use the renderer's actual hit indices for interactive selection. Check the result status before using the distance in metres.

Mesh searches and fitting run locally in a cancellable worker. The geometry is tessellated. Curved surfaces may resolve to small flat facets and curved edges to individual segments. Gaps, mismatched seams and mesh quality affect which triangles form a face. Very large comparisons can use considerable memory. Use Clear or Cancel to start over.

### Headless engineering SDK

Import from `src/sdk/engineering.ts` for the CAD and physics interfaces without
loading a renderer, Svelte or browser workers. After opening a B-Rep session,
pass its current snapshot and study to the pure calculation.

```ts
import { readMassStudy, assemblyMass, type BRepSession } from './src/sdk/engineering'

async function evaluate(session: BRepSession, signal: AbortSignal) {
  const study = await readMassStudy(session, 'all', new Set(), signal)
  const { assignments, gravityMps2 } = session.physics.snapshot()
  return assemblyMass(study, assignments, gravityMps2)
}
```

[Ideal gear pair](examples/gear-pair.ts) shows how a separate app can use
`momentAboutAxis` to compute input inertia and a follower's signed motion.
See [the engineering architecture](ARCHITECTURE.md#physical-model-and-application-boundaries)
for the limits and the path to a solver.

## Development

Use Node 22.12+ or 24 and npm. Run npm ci, then npm run build. During development, target the changed behavior, for example `node --import tsx --test tests/slide-sweep.test.ts`. GitHub Actions runs the full Node 22/24 suite and browser matrix daily at 08:00 India time (02:30 UTC). Pushes to main and pull requests check the epic register and build on Node 24. A manual workflow dispatch runs the full matrix. Use npm run dev for local development. Run node --import tsx examples/export.ts to regenerate the GLB from the procedural sample. The tests cover metre conversion, malformed STL, a transformed GLB, sample integrity and history branching. The production bundle is self-contained. For a future Cloudflare Pages build use npm run build and dist. Headers are in public/_headers. The hosted preview is deployed separately from GitHub.

## Native inspection tests

With the pinned replicad-opencascadejs 1.2.1 distribution extracted outside
the repository, run `node --import tsx tests/step_analytic.mjs /path/to/dist`
for a rotated occurrence, mixed references, a sphere and a tilted inertia tensor.
After building and installing Playwright, run
`python tests/step_smoke.py --assets /path/to/dist` for the 390 px CPU case.
Add `--width 1280 --webgl` for desktop. These tests use upstream reader files
locally and do not bundle them with the app.

## Browser smoke tests

The desktop WebGL scenario checks submitted draw calls on 500 repeated
parts, a selection, isolation, undo and a section cut.

The browser regression suite runs all twelve scenarios. Six exercise the
viewer across WebGL and CPU, two check linked gears and project reopening,
and four check layouts. Each case starts an isolated Chromium process.
For local debugging the default is serial. Add `--workers 3` to reproduce
GitHub Actions scheduling. The runner reports elapsed seconds per case,
requires all twelve results and propagates worker failures. Use a normal
Python interpreter with assertions enabled.

After the build, generate the sample with `node --import tsx examples/export.ts`. In a Python virtual environment install `python -m pip install playwright==1.56.0`, then run `python -m playwright install chromium` and `python tests/browser_smoke.py`. The tests open the local standalone file at desktop and phone dimensions, with WebGL via SwiftShader and with WebGL disabled. They cover filtering, isolation, history, camera controls, worker import, failed import recovery, sample restoration, group search, a 100 mm snapped distance, surface picks, section filtering, midpoint snaps, unit switching and perpendicular distances in both directions.

## Scope

This is a public technical preview. Open trusted files up to 25 MiB. GLB imports are capped at 500 mesh groups and 1,000,000 triangles after expansion. Use a self-contained binary with triangle meshes and optional node or shape animation. Skins and required extensions remain unsupported. The worker flattens rest transforms for inspection and preserves supported base colors and textures. Names and triangle geometry are useful for inspection. The viewer keeps mesh parent paths for navigation. Full material effects, persistent identity across imports and CAD topology are outside this preview. STL is a single part. No automatic project saving. Large inputs can exhaust memory even below the limit. The sample is illustrative and is not a mechanically validated design.

The project uses one Vite package with independent materials, physics and project libraries under `src/lib`. Svelte owns the shell. The SDK owns visibility history, worker import and the Three.js adapter. Rendering is on demand on the main thread. See ROADMAP.md for the next engineering gates.

### Reuse a configured component

Select a furniture item in Design and choose **Save to my components**.
Open **Library → My components** to preview an independent copy. A device
can hold 64 saved presets. Deleting a preset leaves placed copies intact.
They keep the dimensions, finish, physical settings and source version.
The library excludes original positions, measurement records and rates.

In **Inputs**, use **All inputs** or search within any tab. Proposed
values and validation messages appear above Apply. **Export schema** saves
permitted field definitions and a JSON Schema for proposals, without
exporting current values or authorizing external commands.
