import { tessellate } from './meshing.js'
import { propertyReader, surface } from './properties.js'
import { assembly } from './assembly.js'

// This module lives inside a dedicated worker for one model.
const mm = 0.001
const faces = new Map()
let oc
export let properties
let occurrences

// Reuse the loaded shapes and their face identities. Display buffers have
// already been transferred to the host when the Viewer requests this.
export function motionDetails() {
  if (!occurrences || occurrences.length > 256) throw Error('Motion supports up to 256 parts.')
  return occurrences.map(({id,faceIds}) => ({
    id, surfaces: faceIds.map(key => surface(oc, faces.get(key))), massShape: properties(id).solid
  }))
}

export function importModel(kernel, bytes, motion = false) {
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
    try {
      const layout = assembly(oc, reader, root, bytes)
      properties = propertyReader(oc, layout)
      const model = tessellate(oc, root, layout, faces)
      occurrences = model.parts.map(({id,faceIds}) => ({id,faceIds}))
      if (motion) motionDetails().forEach((details,i) => Object.assign(model.parts[i], details))
      return model
    }
    finally { root.delete() }
  } finally {
    reader.delete()
  }
}

function xyz(point) {
  try { return [point.X() * mm, point.Y() * mm, point.Z() * mm] }
  finally { point.delete() }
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
      surfaces: [surface(oc, first), surface(oc, second)],
      toleranceMetres: Math.max(deflection, oc.BRep_Tool.Tolerance(first), oc.BRep_Tool.Tolerance(second)) * mm }
  } finally {
    query.delete()
  }
}
