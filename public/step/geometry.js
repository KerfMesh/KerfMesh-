import { assembly } from './assembly.js'

// This module lives inside a dedicated worker for one model.
const mm = 0.001
const faces = new Map()
let oc

export function importModel(kernel, bytes) {
  oc = kernel

  const path = '/fixture.step'
  const reader = new oc.STEPControl_Reader()
  try {
    oc.FS.writeFile(path, new Uint8Array(bytes))
    // Release the virtual file before translation and meshing reach their peak.
    try {
      if (reader.ReadFile(path) !== oc.IFSelect_ReturnStatus.IFSelect_RetDone)
        throw Error('Cannot read STEP data')
    } finally { oc.FS.unlink(path) }
    if (reader.TransferRoots() < 1) throw Error('Cannot translate STEP roots')
    const root = reader.OneShape()
    try { return tessellate(root, assembly(oc, reader, root, bytes)) }
    finally { root.delete() }
  } finally {
    reader.delete()
  }
}

function xyz(point) {
  try { return [point.X() * mm, point.Y() * mm, point.Z() * mm] }
  finally { point.delete() }
}

function appendFace(face, part, budget) {
  const location = new oc.TopLoc_Location()
  const mesh = oc.BRep_Tool.Triangulation(face, location, 0)
  const transform = location.Transformation()
  const reverse = face.Orientation() === oc.TopAbs_Orientation.TopAbs_REVERSED
  try {
    if (!mesh || !mesh.NbTriangles() || (budget.triangles += mesh.NbTriangles()) > 200000)
      throw Error('Missing tessellation or STEP preview limit exceeded')
    const index = part.faceIds.length
    const id = 'face-' + faces.size
    part.faceIds.push(id)
    faces.set(id, face)
    for (let i = 1; i <= mesh.NbTriangles(); i++) {
      const triangle = mesh.Triangle(i)
      for (const corner of reverse ? [1, 3, 2] : [1, 2, 3]) {
        const point = mesh.Node(triangle.Value(corner))
        point.Transform(transform)
        part.positions.push(...xyz(point))
      }
      part.triangles.push(index)
      triangle.delete()
    }
  } finally {
    transform.delete()
    mesh?.delete()
    location.delete()
  }
}

function tessellate(root, layout) {
  const mesher = new oc.BRepMesh_IncrementalMesh(root, 0.1, false, 0.5, false)
  const budget = { triangles: 0 }
  try {
    if (!mesher.IsDone()) throw Error('Tessellation failed')
    return layout.parts.map(({ indices, ...meta }) => {
      const part = { positions: [], triangles: [], faceIds: [] }
      for (const i of indices) appendFace(layout.faces[i], part, budget)
      return { ...meta, shade: 0x999999, lift: 0, faceIds: part.faceIds,
        positions: new Float32Array(part.positions), triangleFaces: new Uint32Array(part.triangles) }
    })
  } finally { mesher.delete() }
}

export function minimum(a, b) {
  const first = faces.get(a), second = faces.get(b)
  if (!first || !second) throw Error('Unknown face')
  const query = new oc.BRepExtrema_DistShapeShape()
  try {
    const deflection = 1e-7
    query.SetDeflection(deflection)
    query.LoadS1(first)
    query.LoadS2(second)
    if (!query.Perform() || !query.NbSolution()) return { status: 'unavailable', reason: 'No minimum' }
    return { status: 'ok', metres: query.Value() * mm,
      witnesses: [xyz(query.PointOnShape1(1)), xyz(query.PointOnShape2(1))],
      toleranceMetres: Math.max(deflection, oc.BRep_Tool.Tolerance(first), oc.BRep_Tool.Tolerance(second)) * mm }
  } finally {
    query.delete()
  }
}
