# Sketch Workshop 1.0.0

Open from Apps. The starting rectangle has driving dimensions. Edit one of those dimensions, select an edge and try an arc or S curve. To draw a new profile choose **New outline**, tap points counterclockwise on the grid, then choose **Close profile**. A valid profile creates a body. Choose XY, YZ or XZ and edit depth, pattern or a full revolution. Undo and redo operate on document commands. View rotation changes only the preview.

The local v1 .kmsketch file stores the profile, constraints, body parameters, title and tolerance. Reopen it from Apps. Recovery uses the shared opt-in workspace service. The 120,000 byte limit, one body, 48 point limit, 400 × 300 mm area and 1–50 mm grid bound the preview. Invalid edits leave the last valid document in place. Horizontal, vertical and driving width or height rules cover a limited set of constraints.

The preview samples curves. SVG dimensions refer to the sampled profile bounds. Binary STL coordinates use millimetres. Neither export preserves parametric history. Keep the project file for editing. Verify fabrication geometry separately.

[Command and format checks](../../../tests/workshop.test.ts) exercise edits, history, serialization, mesh closure, containment and volume.
