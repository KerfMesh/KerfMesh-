// This module lives inside a dedicated worker for one model.
const mm = 0.001
const faces = new Map()
let oc

export function importModel(kernel, bytes) {
  oc = kernel
  return tessellate(readSolid(bytes))
}

function readSolid(bytes) {
  const path = '/fixture.step'
  const reader = new oc.STEPControl_Reader()
  oc.FS.writeFile(path, new Uint8Array(bytes))
  try {
    if (reader.ReadFile(path) !== oc.IFSelect_ReturnStatus.IFSelect_RetDone || reader.TransferRoots() < 1)
      throw Error('Cannot translate STEP roots')
    return reader.OneShape()
  } finally {
    reader.delete()
    oc.FS.unlink(path)
  }
}

function xyz(point) {
  try { return [point.X() * mm, point.Y() * mm, point.Z() * mm] }
  finally { point.delete() }
}

function appendFace(face, positions, triangles) {
  const location = new oc.TopLoc_Location()
  const mesh = oc.BRep_Tool.Triangulation(face, location, 0)
  const transform = location.Transformation()
  const reverse = face.Orientation() === oc.TopAbs_Orientation.TopAbs_REVERSED
  if (faces.size >= 10000 || !mesh || !mesh.NbTriangles() || triangles.length + mesh.NbTriangles() > 200000)
    throw Error('Missing tessellation or STEP preview limit exceeded')
  const index = faces.size
  faces.set('face-' + index, face)
  try {
    for (let i = 1; i <= mesh.NbTriangles(); i++) {
      const triangle = mesh.Triangle(i)
      for (const corner of reverse ? [1, 3, 2] : [1, 2, 3]) {
        const point = mesh.Node(triangle.Value(corner))
        point.Transform(transform)
        positions.push(...xyz(point))
      }
      triangles.push(index)
      triangle.delete()
    }
  } finally {
    transform.delete()
    mesh.delete()
    location.delete()
  }
}

function tessellate(solid) {
  const mesher = new oc.BRepMesh_IncrementalMesh(solid, 0.1, false, 0.5, false)
  const explorer = new oc.TopExp_Explorer(solid, oc.TopAbs_ShapeEnum.TopAbs_FACE)
  const positions = [], triangles = []
  try {
    if (!mesher.IsDone()) throw Error('Tessellation failed')
    for (; explorer.More(); explorer.Next()) {
      const shape = explorer.Current()
      const face = oc.TopoDS.Face(shape)
      shape.delete()
      appendFace(face, positions, triangles)
    }
    if (!faces.size) throw Error('STEP file has no faces')
    return { id: 'step', name: 'STEP model', shade: 0x999999, lift: 0, faceIds: [...faces.keys()],
      positions: new Float32Array(positions), triangleFaces: new Uint32Array(triangles) }
  } finally {
    explorer.delete()
    mesher.delete()
    solid.delete()
  }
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
