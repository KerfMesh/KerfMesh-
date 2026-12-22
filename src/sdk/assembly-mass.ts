import type { XYZ } from './contracts'
import { uniformMass, type BRepSession, type CadProperties } from './kernel'

export type Material = { readonly name: string; readonly densityKgM3?: number }
export type MassScope = 'all' | 'visible'
export type Occurrence = CadProperties & { readonly path: string }
export interface MassStudy {
  readonly scope: MassScope
  readonly previewWarning?: string
  readonly omittedParts: number
  readonly occurrences: readonly Occurrence[]
}

/** Bound the worker queue to one native integration at a time. */
export async function readMassStudy(model: BRepSession, scope: MassScope, hidden: ReadonlySet<string>,
  signal: AbortSignal, progress?: (done: number, total: number) => void): Promise<MassStudy> {
  signal.throwIfAborted()
  const { parts, previewWarning, omittedParts } = model
  if (!parts.length) throw Error('Open a STEP model')
  const included = parts.filter(p => scope === 'all' || !hidden.has(p.id))
  const occurrences: Occurrence[] = []
  progress?.(0, included.length)
  for (const part of included) {
    const value = await model.properties(part, undefined, signal)
    const path = [...(part.groups ?? []), part].map(node => node.name).join(' / ')
    occurrences.push({ ...value, path })
    progress?.(occurrences.length, included.length)
  }
  signal.throwIfAborted()
  if (model.parts !== parts) throw Error('The STEP model changed')
  return { scope, previewWarning, omittedParts, occurrences }
}

/** Sum placed solids independently. A missing input never becomes a zero-mass component. */
export function assemblyMass(study: MassStudy, assignments: ReadonlyMap<string, Material>) {
  const { scope, occurrences, previewWarning, omittedParts } = study
  const ids = new Set<string>()
  const first = occurrences[0]
  let volume = 0, mass = 0, invalidSolids = 0, missingDensities = 0
  const center: XYZ = [0,0,0]
  const parts = occurrences.map(part => {
    const { partId, solid } = part
    if (ids.has(partId) || part.generation !== first.generation || part.shapeRevision !== first.shapeRevision
      || part.kernel !== first.kernel) throw Error('Duplicate occurrence or mixed STEP revisions')
    ids.add(partId)
    const material = assignments.get(partId)
    const result = uniformMass(solid, material?.densityKgM3 ?? 0)
    if (!solid || !(solid.volumeM3 > 0) || !Number.isFinite(solid.volumeM3) ||
      solid.centerM.length !== 3 || !solid.centerM.every(Number.isFinite)) invalidSolids++
    else {
      volume += solid.volumeM3
      if (!result) missingDensities++
      else {
        const next = mass + result.massKg
        // Running weighted mean avoids forming large first moments.
        for (let i = 0; i < 3; i++)
          center[i] = center[i] * (mass / next) + solid.centerM[i] * (result.massKg / next)
        mass = next
      }
    }
    return { ...part, material: material?.name.trim() || undefined, ...result }
  })
  const complete = parts.length > 0 && invalidSolids === 0 && (scope === 'visible' || omittedParts === 0)
  const volumeM3 = complete && Number.isFinite(volume) ? volume : null
  const valid = volumeM3 !== null && !missingDensities && Number.isFinite(mass) && center.every(Number.isFinite)
  return { scope, previewWarning, omittedParts, invalidSolids, missingDensities, parts, volumeM3,
    massKg: valid ? mass : null, centerM: valid ? center : null, coordinateFrame: 'world',
    assumptions: 'Uniform density per occurrence, uniform gravity, overlaps counted separately' }
}
