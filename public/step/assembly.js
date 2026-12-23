import { products } from './products.js'

// Every shape returned here owns a native handle. The final face list
// and placed leaves are retained for measurement until worker termination.
function walk(oc, shape, kind, visit) {
  const it = new oc.TopExp_Explorer(shape, oc.TopAbs_ShapeEnum[kind])
  try {
    for (; it.More(); it.Next()) {
      const item = it.Current()
      try { visit(item) } finally { item.delete() }
    }
  } finally { it.delete() }
}

function faceIndex(oc, root) {
  const faces = [], buckets = new Map()
  const hash = face => oc.ReplicadShapeHasher.HashCode(face, 2147483647)
  walk(oc, root, 'TopAbs_FACE', shape => {
    if (faces.length >= 10000) throw Error('STEP preview limit is 10,000 faces')
    const key = hash(shape)
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(faces.length)
    faces.push(oc.TopoDS.Face(shape))
  })
  if (!faces.length) throw Error('STEP file has no faces')
  function match(shape, used) {
    const indices = []
    walk(oc, shape, 'TopAbs_FACE', face => {
      const bucket = buckets.get(hash(face))
      const index = bucket?.find(i => !used.has(i) && faces[i].IsEqual(face))
      if (index === undefined) throw new Unmapped()
      used.add(index)
      indices.push(index)
    })
    if (!indices.length) throw new Unmapped()
    return indices
  }
  return { faces, match }
}

class Unmapped extends Error {}

function rootIds(reader, model) {
  const ids = []
  if (reader.NbRootsForTransfer() > 1000) throw new Unmapped()
  for (let i = 1; i <= reader.NbRootsForTransfer(); i++) {
    const entity = reader.RootForTransfer(i)
    try { ids.push(model.IdentLabel(entity)) } finally { entity.delete() }
  }
  return ids
}

// STEP instance labels need not equal OCCT's sequential entity numbers.
function entityNumbers(model, nodes) {
  const wanted = new Set()
  function collect(node) {
    wanted.add(node.entity)
    node.children.forEach(collect)
  }
  nodes.forEach(collect)
  const numbers = new Map()
  for (let i = 1; i <= model.NbEntities() && numbers.size < wanted.size; i++) {
    const entity = model.Entity(i)
    try {
      const label = model.IdentLabel(entity)
      if (wanted.has(label)) numbers.set(label, i)
    } finally { entity.delete() }
  }
  if (numbers.size !== wanted.size) throw new Unmapped()
  return numbers
}

function placedShape(reader, number, parent) {
  const before = reader.NbShapes()
  if (!reader.TransferOne(number) || reader.NbShapes() !== before + 1) throw new Unmapped()
  const shape = reader.Shape(before + 1)
  if (!parent) return shape
  try { return shape.Moved(parent) } finally { shape.delete() }
}

// A placed leaf already includes every parent transformation. OCCT uses mm.
function placement(oc, shape) {
  const location = shape.Location()
  try {
    const tr = location.Transformation()
    try {
      if (typeof tr.Value === 'function') {
        const column = j => [1,2,3].map(i => tr.Value(i,j))
        return { originM: column(4).map(n => n * .001), axes: [column(1),column(2),column(3)] }
      }
      // Some bindings expose only point transforms.
      const point = (x,y,z) => {
        const p = new oc.gp_Pnt_3(x,y,z)
        try {
          p.Transform(tr)
          return [p.X(),p.Y(),p.Z()].map(n => n * .001)
        } finally { p.delete() }
      }
      const originM = point(0,0,0)
      const axes = [point(1000,0,0),point(0,1000,0),point(0,0,1000)]
        .map(v => v.map((n,i) => n-originM[i]))
      return { originM, axes }
    } finally { tr.delete() }
  } finally { location.delete() }
}

// Count edge uses in each native wire. Seam edges can occur twice.
function boundary(oc, face) {
  const loops = []
  walk(oc, face, 'TopAbs_WIRE', wire => {
    let edges = 0
    walk(oc, wire, 'TopAbs_EDGE', () => { edges++ })
    if (loops.length <= 64) loops.push(edges)
  })
  return loops.length && loops.length <= 64 && loops.every(n => n>0 && n<=10000)
    ? loops.sort((a,b) => a-b) : null
}

function namedParts(oc, reader, model, bytes, index) {
  const roots = products(bytes, rootIds(reader, model))
  if (!roots) throw new Unmapped()
  const numbers = entityNumbers(model, roots)
  const parts = [], used = new Set()
  function visit(node, groups, parent) {
    const { id, name, children } = node
    const shape = placedShape(reader, numbers.get(node.entity), parent)
    try {
      if (!children.length) {
        const indices = index.match(shape, used)
        parts.push({ id, name, groups, indices, placement: placement(oc, shape),
          boundaries: indices.map(i => boundary(oc, index.faces[i])),
          nativeShape: shape.Oriented(shape.Orientation()) })
        return
      }
      const location = shape.Location()
      const path = [...groups, { id, name }]
      try { for (const child of children) visit(child, path, location) }
      finally { location.delete() }
    } finally { shape.delete() }
  }
  try {
    for (const root of roots) visit(root, [])
    if (used.size !== index.faces.length) throw new Unmapped()
    return parts
  } catch (error) {
    for (const part of parts) part.nativeShape.delete()
    throw error
  }
}

function bySolid(oc, root, index) {
  const parts = []
  try { return splitSolids(oc, root, index, parts) }
  catch (error) {
    for (const part of parts) part.nativeShape?.delete()
    throw error
  }
}

function splitSolids(oc, root, index, parts) {
  const used = new Set()
  walk(oc, root, 'TopAbs_SOLID', solid => {
    if (parts.length >= 1000) throw new Unmapped()
    parts.push({ id: 'solid-' + parts.length, name: 'Solid ' + (parts.length + 1),
      indices: index.match(solid, used), nativeShape: solid.Oriented(solid.Orientation()) })
  })
  if (used.size < index.faces.length) {
    if (parts.length >= 1000) throw new Unmapped()
    const indices = index.faces.map((_, i) => i).filter(i => !used.has(i))
    parts.push({ id: 'surfaces', name: 'Other surfaces', indices })
  }
  return parts
}

export function assembly(oc, reader, root, bytes) {
  const index = faceIndex(oc, root)
  const model = reader.StepModel()
  try {
    return { faces: index.faces, parts: namedParts(oc, reader, model, bytes, index) }
  } catch (error) {
    if (!(error instanceof Unmapped)) throw error
  } finally { model.delete() }
  try {
    return { faces: index.faces, parts: bySolid(oc, root, index) }
  } catch (error) {
    if (!(error instanceof Unmapped)) throw error
    return { faces: index.faces, parts: [{ id: 'step', name: 'STEP model',
      indices: index.faces.map((_, i) => i) }] }
  }
}
