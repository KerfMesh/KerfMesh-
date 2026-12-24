# Home Designer 0.3.0

Open Apps → Home Designer. The example contains three rooms sharing eight metres of wall. Drag in the plan to move a room in 50 mm steps, or edit From left and From back in metres. Use Inputs to move several rooms together or resolve an opening constraint during resizing. A rejected edit leaves the current layout intact. All plan controls refer to the room's unrotated local geometry. Rotation is clockwise about the bounding box, with X right and Z toward the front.

## Exchange

Interior Designer exports **Room.kmspace** from the room properties. Import room previews this file before adding a room. The snapshot includes a local room ID, revision, plan, optional door and window and axis-aligned obstacle bounds. Old files that omit openings use gross wall areas. Bounds provide context only. Furniture recipes, scan readings, security credentials, material data, prices and local application history are outside the exchange format.

Reimport the same ID with a strictly newer revision to replace the snapshot. Location, orientation, level and display name stay local. The link is an offline copy and never polls the source. Revisions describe edits in the source session and can reset after reopening. Detach to create an independent room with a new ID and no source obstacle bounds. Export room retains local room dimensions without building transforms. Use Interior Designer → Scan room → Import room shell to preview a replacement. Only the shell is applied. Furniture bounds are omitted and openings are excluded from new purchases. Undo restores the earlier layout.

Save home writes a .kmhome project. The CSV lists local room positions, revisions and areas. The JSON report contains the model, placements, connections and finish estimate. Local paise rates, waste and measured quantities flow through the SDK estimate service. The estimate excludes labour, tax, structure, services, appliances and furniture.

## Geometric limits

Up to 24 rooms, four consecutively occupied levels and eight Interior floor templates. For an offset front notch, right notch or column, use Inputs to position the cut in metres from the local left or back wall before rotation. Keep 0.5 m of floor on each enclosed side. Rooms can meet at a boundary or fill a recess. Positive floor overlap on the same level is blocked. Aligned door width, height and interval are compared on shared segments. The check cannot assess swing, passage, exit compliance or access. Shared wall segments are counted once for length, twice for internal finishes after opening deductions. A section at fixed global Z uses half-open floor slabs and the maximum clear height of each lower level. It omits slabs, staircases, roof, support checks and wall thickness. Structural and regulatory review remain independent.

[Tests](../../../tests/home75.test.ts) exercise geometry, files, rollback, atomic updates and transfers to Interior and Duct Planner.

## Door alignment

Select the receiving room, import a new .kmspace and confirm the two back-wall doors represent the same opening. **Join at doorway** aligns their centres, turns the imported room by 180° relative to its neighbour and uses the same level. Check the proposed X and Z before committing. No dimensions or source coordinates change. A size mismatch, overlap or clashing adjacent opening blocks this proposal. Ordinary placement is still available. This operation assumes measured, straight walls and does not align camera trajectories.
