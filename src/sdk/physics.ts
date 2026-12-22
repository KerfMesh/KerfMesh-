import type { XYZ } from './contracts'
import type { KernelProperties } from './kernel'

export type Material = { readonly name: string; readonly densityKgM3?: number }
export type Vector3SI = readonly [number, number, number]
/** Symmetric matrix entries (signed off-diagonals), about the centroid in world axes. */
export type Tensor = Readonly<Record<'xx' | 'yy' | 'zz' | 'xy' | 'xz' | 'yz', number>>
export const standardGravity: Vector3SI = Object.freeze([0, -9.80665, 0])

export function validVector(v: Vector3SI) {
  return Array.isArray(v) && v.length === 3 && Number.isFinite(Math.hypot(...v)) && v.every(Number.isFinite)
}

/** One transactional set of inputs per placed model, independent of display and solver. */
export class PhysicalModel {
  private readonly ids: Set<string>
  private materials = new Map<string, Material>()
  private gravity = standardGravity
  private revision = 0

  constructor(occurrences: Iterable<string>) {
    this.ids = new Set(occurrences)
  }

  snapshot() {
    return { revision: this.revision, assignments: new Map(this.materials), gravityMps2: this.gravity }
  }

  /** Patch only named occurrences. An empty material clears the assignment. */
  apply(revision: number, edits: ReadonlyMap<string, Material>, gravityMps2: Vector3SI = this.gravity) {
    if (revision !== this.revision) throw Error('Physical properties changed. Reopen to refresh.')
    if (!validVector(gravityMps2)) throw Error('Invalid gravity vector')
    const next = new Map(this.materials)
    for (const [id, material] of edits) {
      if (!this.ids.has(id)) throw Error('Unknown occurrence')
      const { densityKgM3 } = material
      if (densityKgM3 !== undefined && (!Number.isFinite(densityKgM3) || densityKgM3 <= 0))
        throw Error('Invalid density')
      const name = material.name.trim()
      if (!name && densityKgM3 === undefined) next.delete(id)
      else next.set(id, Object.freeze({ name, densityKgM3 }))
    }
    this.materials = next
    this.gravity = Object.freeze([...gravityMps2] as XYZ)
    this.revision++
  }
}

/** Uniform-density mass for a validated whole solid. Reject missing or nonphysical inputs. */
export function uniformMass(solid: KernelProperties['solid'], densityKgM3: number) {
  if (!solid || !(densityKgM3 > 0) || !Number.isFinite(densityKgM3)) return null
  const massKg = solid.volumeM3 * densityKgM3
  if (!(massKg > 0) || !Number.isFinite(massKg)) return null
  return { massKg, densityKgM3 }
}

/** The second moment matrix C = tr(I)/2 Id - I must be positive semidefinite. */
export function validInertia(t: Tensor) {
  const { xx, yy, zz, xy, xz, yz } = t
  const k = Math.max(xx, yy, zz)
  if (!(Math.min(xx, yy, zz) > 0) || ![k, xy, xz, yz].every(Number.isFinite)) return false
  const h = (xx/k + yy/k + zz/k) / 2
  const a = h - xx/k, b = h - yy/k, c = h - zz/k
  const d = -xy/k, e = -xz/k, f = -yz/k
  const det = a*b*c + 2*d*e*f - a*f*f - b*e*e - c*d*d
  return Math.min(a,b,c, a*b-d*d, a*c-e*e, b*c-f*f, det) >= -1e-12
}

export function gravityLoad(massKg: number | null, gravityMps2: Vector3SI) {
  const force = massKg === null ? null : gravityMps2.map(g => g * massKg) as XYZ
  const gravityForceN = force && validVector(force) ? force : null
  return { gravityMps2, gravityForceN, weightN: gravityForceN && Math.hypot(...gravityForceN) }
}

export function bodyProperties(solid: KernelProperties['solid'], material?: Material,
  gravityMps2: Vector3SI = standardGravity) {
  const mass = uniformMass(solid, material?.densityKgM3 ?? 0)
  const t = solid?.inertiaM5
  let inertiaKgM2: Tensor | null = null
  if (mass && t) {
    const r = mass.densityKgM3
    const scaled = { xx: t.xx*r, yy: t.yy*r, zz: t.zz*r, xy: t.xy*r, xz: t.xz*r, yz: t.yz*r }
    if (validInertia(scaled)) inertiaKgM2 = scaled
  }
  return { material: material?.name.trim() || undefined, ...mass,
    ...gravityLoad(mass?.massKg ?? null, gravityMps2), inertiaKgM2 }
}

export interface RigidBody {
  readonly centerM: Vector3SI
  readonly massKg: number
  readonly inertiaKgM2: Tensor
}

/** Parallel-axis theorem. Reference and body center must be in the same frame. */
export function inertiaAt(body: RigidBody, referenceM: Vector3SI): Tensor {
  const { massKg: m, centerM: p, inertiaKgM2: t } = body
  if (!(m > 0 && Number.isFinite(m)) || !validInertia(t) || !validVector(p) || !validVector(referenceM))
    throw Error('Invalid rigid body or reference')
  const x = p[0]-referenceM[0], y = p[1]-referenceM[1], z = p[2]-referenceM[2]
  return { xx: t.xx+m*(y*y+z*z), yy: t.yy+m*(x*x+z*z), zz: t.zz+m*(x*x+y*y),
    xy: t.xy-m*x*y, xz: t.xz-m*x*z, yz: t.yz-m*y*z }
}

/** Moment in kg·m² about a shaft through pointM in the supplied world direction. */
export function momentAboutAxis(body: RigidBody, pointM: Vector3SI, direction: Vector3SI) {
  const length = Math.hypot(...direction)
  if (!validVector(direction) || !length) throw Error('Invalid axis')
  const [x,y,z] = direction.map(n => n / length)
  const t = inertiaAt(body, pointM)
  const moment = t.xx*x*x + t.yy*y*y + t.zz*z*z + 2*(t.xy*x*y + t.xz*x*z + t.yz*y*z)
  if (!Number.isFinite(moment) || moment <= 0) throw Error('Unresolved axis inertia')
  return moment
}
