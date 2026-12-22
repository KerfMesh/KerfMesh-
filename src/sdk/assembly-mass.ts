import type { XYZ } from './contracts'
import type { BRepSession, CadProperties } from './kernel'
import { bodyProperties, gravityLoad, inertiaAt, standardGravity, validInertia,
  type Material, type Tensor, type Vector3SI } from './physics'

export type { Material } from './physics'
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
export function assemblyMass(study: MassStudy, assignments: ReadonlyMap<string, Material>,
  gravityMps2: Vector3SI = standardGravity) {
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
    const result = bodyProperties(solid, material, gravityMps2)
    if (!solid || !(solid.volumeM3 > 0) || !Number.isFinite(solid.volumeM3) ||
      solid.centerM.length !== 3 || !solid.centerM.every(Number.isFinite)) invalidSolids++
    else {
      volume += solid.volumeM3
      if (!result.massKg) missingDensities++
      else {
        const next = mass + result.massKg
        // Running weighted mean avoids forming large first moments.
        for (let i = 0; i < 3; i++)
          center[i] = center[i] * (mass / next) + solid.centerM[i] * (result.massKg / next)
        mass = next
      }
    }
    return { ...part, ...result }
  })
  const complete = parts.length > 0 && invalidSolids === 0 && (scope === 'visible' || omittedParts === 0)
  const volumeM3 = complete && Number.isFinite(volume) ? volume : null
  const valid = volumeM3 !== null && !missingDensities && Number.isFinite(mass) && center.every(Number.isFinite)
  const massKg = valid ? mass : null
  const inertiaKgM2 = valid ? combinedInertia(parts, center) : null
  return { ...gravityLoad(massKg, gravityMps2), inertiaKgM2,
    scope, previewWarning, omittedParts, invalidSolids, missingDensities, parts, volumeM3,
    massKg, centerM: valid ? center : null, coordinateFrame: 'world',
    assumptions: 'Uniform density per occurrence, uniform gravity, overlaps counted separately' }
}

function combinedInertia(parts: (Occurrence & ReturnType<typeof bodyProperties>)[], center: XYZ) {
  const total = { xx: 0, yy: 0, zz: 0, xy: 0, xz: 0, yz: 0 }
  for (const { solid, massKg, inertiaKgM2 } of parts) {
    if (!solid || !massKg || !inertiaKgM2) return null
    const shifted = inertiaAt({ centerM: solid.centerM, massKg, inertiaKgM2 }, center)
    for (const key of Object.keys(total) as (keyof Tensor)[]) total[key] += shifted[key]
  }
  return validInertia(total) ? total : null
}
