# Sketch Workshop 1.2.0

Open from Apps. The starting rectangle has driving dimensions. Edit one of those dimensions, select an edge and try an arc or S curve. To draw a new profile choose **New outline**, tap points counterclockwise on the grid, then choose **Close profile**. A valid profile creates a body. Choose XY, YZ or XZ and edit depth, pattern or a full revolution. Undo and redo operate on document commands. View rotation changes only the preview.

The local v1 .kmsketch file stores the profile, constraints, body parameters, title and tolerance. Reopen it from Apps. Recovery uses the shared opt-in workspace service. The 120,000 byte limit, one body, 48 point limit, 400 × 300 mm area and 1–50 mm grid bound the preview. Invalid edits leave the last valid document in place. Horizontal, vertical and driving width or height rules cover a limited set of constraints.

The preview samples curves. SVG dimensions refer to the sampled profile bounds. Binary STL coordinates use millimetres. Neither export preserves parametric history. Keep the project file for editing. Verify fabrication geometry separately.

[Command and format checks](../../../tests/workshop.test.ts) exercise edits, history, serialization, mesh closure, containment and volume.

## Drawing sheet

Close a profile and choose **Drawing sheet**. The main view shows the local profile and width and height with a symmetric tolerance. Edit driving constraints in Parameters. The A–A cutting plane follows an adjustable 1–99% of the local profile height. The section pairs scan-line crossings using half-open intervals. Extruded profiles show the depth and every patterned copy. Revolved profiles show the corresponding annuli. Detail B is clipped and centred at vertex 1, with 1–20× magnification relative to the profile. A positive line-profile tolerance adds a separate feature control note for B. This is GD&T groundwork only. No datum scheme or compliance check is inferred.

The v1 document retains dimensions, sheet annotation, form tolerance, zoom and cut. Earlier drawings default to mid-height, 3× detail and no form note. Use **Sheet SVG** or **Sheet DXF** for a 500 × 400 mm drawing at the labelled scales. DXF layers separate profile, cut, hatch, section, detail, dimensions, frame and notes. Geometry is sampled, and dimensions become linework and text in neutral output. Keep the project for editing.

[Section and persistence tests](../../../tests/workshop85.test.ts) include a concave cut and turned ring. The [independent DXF reader](../../../scripts/validate85.py) verified both examples in millimetres and found zero audit errors.

## Native handoff

CAD recipe exports the solved profile in millimetres in XY, YZ or ZX. The [local authoring tool](../../../tools/cad/README.md) turns Profile.json into a native STEP solid and a GLB. Curves use the preview's sampled segments, up to 128 vertices. Copies with no gap are refused by the native pattern operation. Retain .kmsketch for editable dimensions, rules and drawing notes.
