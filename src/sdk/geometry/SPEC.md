# Mesh feature geometry

The geometry worker calculates distances between bounded mesh features. Inputs use assembled coordinates in metres. It depends on Three.js math primitives and typed messages. It has no viewer, renderer, file loader or DOM dependency.

## Interface

- `evaluate(request: Request): Result`
- `preview(pick, cut?)` returns an outline and anchor with dimensions in metres and square metres.
- `outline(pick: Pick, cut?: Request['cut']): XYZ[]`
- `closest(left: Primitive[], right: Primitive[]): Pair`

## Invariants

- A pick refers to a non-indexed triangle. An edge is a single straight boundary segment of the hit patch. A face is an edge-connected patch with exactly shared vertices, an absolute normal dot product of at least 1 − 1e−8 and vertex distances from the seed plane within 1e−5 times its longest side.
- Use the original boundary for edge picks. Clip the selected features to the retained half-space before measuring. Do not add a cap. Ignore degenerate surface triangles. Outlines above 2,048 segments per feature are omitted.
- The bounding-box hierarchy may prune only when the lower bound cannot improve the current pair. Return points in A/B order. Distances apply to surfaces, including a fully enclosed mesh.
- Equal-direction and opposite-direction normals both yield zero degrees. Never infer CAD topology or manufacturing tolerance from this result.
- Preserve the caller's mesh buffers. Run all mesh searches in a worker. Point-only analysis takes constant time.
- Return projections in A/B order. Line and plane projections use infinite supports. Mark extensions beyond retained segments, patches and picked triangles. Surface and vertex references require the clicked triangle normal. A tree anchor sits on retained skin nearest the part box centre. A part reference requires a foot inside a retained facet. Missing feet have a reason and no distance.
- Midpoints use the retained segment. A circular rim must have a closed, unbranched loop of at least eight segments on a coplanar patch. Reject split loops, chords above 1.42 radii and maximum radial deviations above 0.5% of mean radius. The algebraic fit estimates a centre in the rim plane. Minimum uses that centre and perpendicular uses the plane. A fit does not establish bore geometry.

- A dimension triangle uses the existing normal endpoints and a base on the receiving line or plane. A part reference projects its anchor into the chosen facet plane. The common normal chooses the larger anchor offset, preferring A for a tie. Use 3D lengths before camera projection. Omit the triangle for missing feet.

## Posed mesh clearance

Use a bounding-box lower bound for surface distance. At zero gap, search
all remaining overlapping boxes until finding a transverse intersection
through the interiors of both triangles. Coplanar overlaps and boundary
touches alone are inconclusive for penetration. The tolerance is numerical
and does not represent CAD accuracy. Return witnesses in world metres.

## Sampled motion

Evaluate 2–61 evenly spaced absolute positions in traversal order, including
both endpoints. Preserve the caller's study, pair order and source buffers.
Store the first index with minimum observed distance separately from the
first strict crossing, including after a zero-gap contact. Keep fixed parts
still. Validate joint kind, limits, count and work budget before sampling.
A coarse pass can miss short crossings. Include a fixture proving this.
