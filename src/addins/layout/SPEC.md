# Layout Lab 1.0.0

Trusted local hybrid example. Open from Apps, then Library. Place a
mechanical fastener, architectural door and datum symbol. A tap in either
projection sets the centre on a 10 mm grid. Arrows move by one grid unit
and Shift moves ten. Rotate before placing. Cancel must leave the drawing
unchanged. The symbols are schematic.

Plan and axonometric views receive separate read leases. Only the
controller writes. Place, resize via Inputs, undo, redo, close one view
and switch to another workspace. The other workspace must stay unchanged.
On wide displays dock Apps and compare the quantity table, cards and
tree. All use the same controller with isolated custom elements. Closing
the package drops its contributions and subscriptions.

Save and reopen .kmlayout through Apps. Verify the original definition
versions, positions, rotations and quantities. The local file limit is
200 KB. Export SVG and check the 6 × 4 m plan at 1:25 with the print
dialog set to actual size. This example is separate from the 3D solver
and supports the three bundled symbol types only.

## 1.1.0 · Placement

Drag a Library tile into either Plan or Axonometric. Dropping inside creates a pending preview. Confirm placement to commit. Dropping outside, cancelling the pointer or pressing Escape discards the preview. Alternatively select an item and move it with arrow keys in 10 mm steps or 100 mm with Shift. Both views share one writer and one undo history. Check search and focus in light and dark themes. [Provider checks](../../../tests/workshop.test.ts) exercise two independent placements per provider.
