// Integrate OCCT surfaces, independent of the preview's tessellation.
const precision = 1e-7

function area(oc, shape) {
  const props = new oc.GProp_GProps()
  try {
    const error = oc.BRepGProp.SurfaceProperties(shape, props, precision, false)
    const value = props.Mass()
    if (!(error >= 0 && error <= precision) || !Number.isFinite(value) || value <= 0)
      throw Error('Surface area did not converge')
    return value * 1e-6
  } finally { props.delete() }
}

function count(oc, shape, type, avoid) {
  const kinds = oc.TopAbs_ShapeEnum
  const it = new oc.TopExp_Explorer(shape, kinds[type], kinds[avoid ?? 'TopAbs_SHAPE'])
  let n = 0
  try {
    for (; it.More(); it.Next()) n++
    return n
  } finally { it.delete() }
}

function closedSolid(oc, shape) {
  if (count(oc, shape, 'TopAbs_SOLID') !== 1 ||
      count(oc, shape, 'TopAbs_FACE', 'TopAbs_SOLID')) return false
  const shells = new oc.TopExp_Explorer(shape, oc.TopAbs_ShapeEnum.TopAbs_SHELL)
  try {
    if (!shells.More()) return false
    for (; shells.More(); shells.Next()) {
      const shell = shells.Current()
      try { if (!oc.BRep_Tool.IsClosed(shell)) return false }
      finally { shell.delete() }
    }
  } finally { shells.delete() }
  const check = new oc.BRepCheck_Analyzer(shape)
  try { return check.IsValid() } finally { check.delete() }
}

// GProps integrates unit density in mm. Recover the symmetric centroidal
// tensor from quadratic forms without exposing native matrices to JS.
function volumeInertia(oc, props, center) {
  function moment(x, y, z) {
    const dir = new oc.gp_Dir(x, y, z) // normalized by gp_Dir
    try {
      const axis = new oc.gp_Ax1(center, dir)
      try { return props.MomentOfInertia(axis) * 1e-15 }
      finally { axis.delete() }
    } finally { dir.delete() }
  }
  const xx = moment(1,0,0), yy = moment(0,1,0), zz = moment(0,0,1)
  const xy = moment(1,1,0) - (xx + yy) / 2
  const xz = moment(1,0,1) - (xx + zz) / 2
  const yz = moment(0,1,1) - (yy + zz) / 2
  return { xx, yy, zz, xy, xz, yz }
}

function solidProperties(oc, shape) {
  if (!shape || !closedSolid(oc, shape)) return null
  const props = new oc.GProp_GProps()
  try {
    const error = oc.BRepGProp.VolumeProperties(shape, props, precision, true, false)
    const volumeM3 = props.Mass() * 1e-9
    if (!(error >= 0 && error <= precision) || !(volumeM3 > 0 && Number.isFinite(volumeM3))) return null
    const p = props.CentreOfMass()
    try {
      const centerM = [p.X() * 0.001, p.Y() * 0.001, p.Z() * 0.001]
      if (!centerM.every(Number.isFinite)) return null
      const inertiaM5 = volumeInertia(oc, props, p)
      return { volumeM3, centerM, inertiaM5 }
    } finally { p.delete() }
  } finally { props.delete() }
}

/** One index per imported model. No native handles leave the worker. */
export function propertyReader(oc, layout) {
  const index = new Map()
  for (const part of layout.parts) {
    const { nativeShape, indices } = part
    // Detach native objects before the display metadata is transferred.
    delete part.nativeShape
    index.set(part.id, { shape: nativeShape, indices })
  }
  return (partId, faceId) => {
    const part = index.get(partId)
    if (!part) throw Error('Unknown STEP part')
    let faceAreaM2, geometry
    if (faceId !== undefined) {
      const i = part.indices.find(i => 'face-' + i === faceId)
      if (i === undefined) throw Error('Face does not belong to this STEP part')
      faceAreaM2 = area(oc, layout.faces[i])
      geometry = surface(oc, layout.faces[i])
    }
    // An anonymous collection of unmatched faces has no verified solid owner.
    if (!part.summary) {
      const surfaceAreaM2 = part.shape ? area(oc, part.shape)
        : part.indices.reduce((sum, i) => sum + area(oc, layout.faces[i]), 0)
      part.summary = { surfaceAreaM2, solid: solidProperties(oc, part.shape) }
    }
    return { ...part.summary, faceAreaM2, surface: geometry }
  }
}

// BRepAdaptor applies the occurrence placement. Coordinates are world metres.
// The underlying geometry is independent of face trimming and mesh deflection.
export function surface(oc, face) {
  const owned = []
  const keep = value => { owned.push(value); return value }
  const xyz = (p, scale) => [p.X() * scale, p.Y() * scale, p.Z() * scale]
  try {
    const adaptor = keep(new oc.BRepAdaptor_Surface(face, true))
    const type = adaptor.GetType(), types = oc.GeomAbs_SurfaceType
    if (type === types.GeomAbs_Sphere) {
      const sphere = keep(adaptor.Sphere())
      return { kind: 'sphere', centerM: xyz(keep(sphere.Location()), 0.001), radiusM: sphere.Radius() * 0.001 }
    }
    if (type !== types.GeomAbs_Cylinder && type !== types.GeomAbs_Plane) return null
    const cylinder = type === types.GeomAbs_Cylinder
    const shape = keep(cylinder ? adaptor.Cylinder() : adaptor.Plane())
    const axis = keep(shape.Axis())
    const originM = xyz(keep(axis.Location()), 0.001)
    const direction = xyz(keep(axis.Direction()), 1)
    return cylinder
      ? { kind: 'cylinder', originM, direction, radiusM: shape.Radius() * 0.001 }
      : { kind: 'plane', originM, direction }
  } finally {
    for (const handle of owned.reverse()) handle.delete()
  }
}
