# Mesh feature geometry

The geometry worker calculates distances between bounded mesh features. Inputs use assembled coordinates in metres. It depends on Three.js math primitives and typed messages. It has no viewer, renderer, file loader or DOM dependency.

## Interface

- `evaluate(request: Request): Result`
- `outline(pick: Pick, cut?: Request['cut']): XYZ[]`
- `closest(left: Primitive[], right: Primitive[]): Pair`

## Invariants

- A pick refers to a non-indexed triangle. An edge is a single straight boundary segment of the hit patch. A face is an edge-connected patch with exactly shared vertices, an absolute normal dot product of at least 1 − 1e−8 and vertex distances from the seed plane within 1e−5 times its longest side.
- Use the original boundary for edge picks. Clip the selected features to the retained half-space before measuring. Do not add a cap. Ignore degenerate surface triangles. Outlines above 2,048 segments per feature are omitted.
- The bounding-box hierarchy may prune only when the lower bound cannot improve the current pair. Return points in A/B order. Distances apply to surfaces, including a fully enclosed mesh.
- Equal-direction and opposite-direction normals both yield zero degrees. Never infer CAD topology or manufacturing tolerance from this result.
- Keep calculations off the UI thread and preserve the caller's mesh buffers when cancelling.
