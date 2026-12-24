# Room Services 1.0.0

Open Apps → Room Services. Choose straight or offset runs, or load a .kmspace snapshot from Interior Designer. The same architectural space object is validated by Home Designer's building API. The .kmservices file keeps the snapshot and its revision. Detach to resize. Room edits in another project require a fresh snapshot.

The plan shows the selected service and obstacles. Centres are 300 mm from the side walls at 80%, 50% and 20% of room height for air, conduit and water. Each uses a horizontal orthogonal path with direct and single-lane candidates. The selection minimizes blockers, length and bends in that order. The room cut and axis-aligned obstacles include the selected radius and clearance. A blocked candidate is diagnostic. The planner cannot infer a vertical riser or guarantee that no longer path exists.

Velocity is demand in cubic metres per second divided by circular bore area. Cable fill is the sum of circular cable sections divided by bore area. This model treats outside and inside diameters as equal, without fittings, pressure loss, insulation, load calculations or compliance checks. Each clear run consumes actual length plus the user waste percentage. Bends are charged individually. A blocked service or 100% cable fill withholds the overall estimate. Local example INR rates are editable. No supplier quote or construction approval is implied.

[Regression checks](../../../tests/roadmap86.test.ts) exercise a 5.4 m straight run, column detour, blocked room, cutout, charged bends, cable fill, snapshot reload and resizing.
