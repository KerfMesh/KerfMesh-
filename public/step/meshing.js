// Display detail never changes the native faces used for CAD distance queries.
const maxTriangles = 1_000_000

function meshShape(oc, shape, deflection, angle) {
  const job = new oc.BRepMesh_IncrementalMesh(shape, deflection, false, angle, false)
  try { return job.IsDone() } finally { job.delete() }
}

function inspectMesh(oc, face, visit) {
  const location = new oc.TopLoc_Location()
  let mesh
  try {
    mesh = oc.BRep_Tool.Triangulation(face, location, 0)
    return visit(mesh, location)
  } finally {
    mesh?.delete()
    location.delete()
  }
}

function countTriangles(oc, faces) {
  return faces.map(face => inspectMesh(oc, face, mesh => mesh?.NbTriangles() ?? 0))
}

function plan(oc, root, faces) {
  const levels = [[0.1, 0.5], [0.5, 0.85], [2, 1.2]]
  let total = 0
  for (const [deflection, angle] of levels) {
    // OCCT normally reuses finer triangles. Clear only the display cache.
    if (deflection > 0.1) oc.BRepTools.Clean(root)
    if (!meshShape(oc, root, deflection, angle)) continue
    let counts = countTriangles(oc, faces)
    total = counts.reduce((a, b) => a + b, 0)
    if (total > maxTriangles) continue
    if (counts.includes(0)) {
      // Retry isolated faces. Recount afterwards because occurrences can share topology.
      let attempts = 0
      for (const [i, count] of counts.entries()) {
        if (!count && attempts++ < 64) meshShape(oc, faces[i], deflection / 2, 0.35)
      }
      counts = countTriangles(oc, faces)
      total = counts.reduce((a, b) => a + b, 0)
    }
    if (total > 0 && total <= maxTriangles) return { counts, reduced: deflection > 0.1 }
  }
  if (total > maxTriangles)
    throw Error('STEP still exceeds 1,000,000 display triangles at low detail. Export fewer parts.')
  throw Error('No STEP faces could be drawn. Try exporting the model again as solid bodies.')
}

// Transform shared nodes once per face, then expand to the viewer's non-indexed buffers.
function nodesInMetres(mesh, location) {
  const size = mesh.NbNodes()
  if (size > 3 * maxTriangles) throw Error('STEP face has too many display vertices')
  const nodes = new Float32Array(size * 3)
  const transform = location.Transformation()
  try {
    for (let i = 0; i < size; i++) {
      const point = mesh.Node(i + 1)
      try {
        point.Transform(transform)
        nodes[3*i] = point.X() * 0.001
        nodes[3*i+1] = point.Y() * 0.001
        nodes[3*i+2] = point.Z() * 0.001
      } finally { point.delete() }
    }
    return nodes
  } finally { transform.delete() }
}

function writeFace(oc, face, part, start) {
  const reverse = face.Orientation() === oc.TopAbs_Orientation.TopAbs_REVERSED
  const order = reverse ? [1, 3, 2] : [1, 2, 3]
  inspectMesh(oc, face, (mesh, location) => {
    const nodes = nodesInMetres(mesh, location)
    let dst = start * 9
    const count = mesh.NbTriangles()
    for (let i = 1; i <= count; i++) {
      const triangle = mesh.Triangle(i)
      try {
        for (const corner of order) {
          const src = (triangle.Value(corner) - 1) * 3
          if (src < 0 || src >= nodes.length) throw Error('Invalid STEP triangle vertex')
          part.positions[dst++] = nodes[src]
          part.positions[dst++] = nodes[src+1]
          part.positions[dst++] = nodes[src+2]
        }
      } finally { triangle.delete() }
    }
  })
}

export function tessellate(oc, root, layout, nativeFaces) {
  const { counts, reduced } = plan(oc, root, layout.faces)
  const parts = []
  for (const { indices, ...meta } of layout.parts) {
    const size = indices.reduce((n, i) => n + counts[i], 0)
    if (!size) continue
    const part = { ...meta, shade: 0x999999, lift: 0, faceIds: [],
      positions: new Float32Array(size * 9), triangleFaces: new Uint32Array(size) }
    if (part.boundaries) part.boundaries = part.boundaries.filter((_,i) => counts[indices[i]])
    let offset = 0
    for (const i of indices) {
      if (!counts[i]) continue
      const face = layout.faces[i], id = 'face-' + i
      writeFace(oc, face, part, offset)
      part.triangleFaces.fill(part.faceIds.length, offset, offset + counts[i])
      offset += counts[i]
      part.faceIds.push(id)
      nativeFaces.set(id, face)
    }
    parts.push(part)
  }
  const missing = counts.filter(count => !count).length
  const omitted = layout.parts.length - parts.length
  const warnings = []
  if (missing) warnings.push('Incomplete STEP · ' + missing + ' of ' + counts.length + ' faces missing')
  if (omitted) warnings.push(omitted + (omitted === 1 ? ' part omitted' : ' parts omitted'))
  if (reduced) warnings.push('Reduced display detail')
  return { parts, omittedParts: omitted, previewWarning: warnings.join(' · ') || undefined }
}
