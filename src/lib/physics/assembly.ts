import type { Material } from '../materials'
import { bodyProperties, gravityLoad, inertiaAt, standardGravity, validInertia,
  type SolidMetrics, type Tensor, type Vector3SI } from './body'

export interface PlacedSolid {
  readonly partId: string
  readonly solid: SolidMetrics | null
  readonly generation: number
  readonly shapeRevision: number
  readonly kernel: string
}

export interface BodyStudy<T extends PlacedSolid> {
  readonly scope: 'all' | 'visible'
  readonly previewWarning?: string
  readonly omittedParts: number
  readonly occurrences: readonly T[]
}

/** Sum placed solids independently. A missing input never becomes a zero-mass component. */
export function assemblyMass<T extends PlacedSolid>(study: BodyStudy<T>, assignments: ReadonlyMap<string, Material>,
  gravityMps2: Vector3SI = standardGravity) {
  const { scope, occurrences, previewWarning, omittedParts } = study
  const ids = new Set<string>()
  const first = occurrences[0]
  let volume = 0, mass = 0, invalidSolids = 0, missingDensities = 0
  const center: [number, number, number] = [0,0,0]
  const parts = occurrences.map(part => {
    const { partId, solid } = part
    if (ids.has(partId) || part.generation !== first.generation || part.shapeRevision !== first.shapeRevision
      || part.kernel !== first.kernel) throw Error('Duplicate occurrence or mixed model revisions')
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

function combinedInertia(parts: (PlacedSolid & ReturnType<typeof bodyProperties>)[], center: Vector3SI) {
  const total = { xx: 0, yy: 0, zz: 0, xy: 0, xz: 0, yz: 0 }
  for (const { solid, massKg, inertiaKgM2 } of parts) {
    if (!solid || !massKg || !inertiaKgM2) return null
    const shifted = inertiaAt({ centerM: solid.centerM, massKg, inertiaKgM2 }, center)
    for (const key of Object.keys(total) as (keyof Tensor)[]) total[key] += shifted[key]
  }
  return validInertia(total) ? total : null
}
