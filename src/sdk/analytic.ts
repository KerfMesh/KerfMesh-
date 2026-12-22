import type { XYZ } from './contracts'

/** World-space supporting geometry. Direction is a unit axis or plane normal.
 * Origin is any point on that reference, never an inferred face centroid. */
export type AnalyticSurface =
  | { readonly kind: 'plane'; readonly originM: XYZ; readonly direction: XYZ }
  | { readonly kind: 'cylinder'; readonly originM: XYZ; readonly direction: XYZ; readonly radiusM: number }
  | { readonly kind: 'sphere'; readonly centerM: XYZ; readonly radiusM: number }

export interface ReferenceComparison {
  readonly reference: 'axes' | 'planes' | 'axis-plane' | 'centers' | 'center-axis' | 'center-plane'
  /** Smaller, unsigned angle. Axis and plane directions have no preferred sign. */
  readonly angleRad?: number
  /** Distance on unbounded references, distinct from a trimmed-face minimum. */
  readonly spacingM?: number
}

const point = (p: XYZ) => Array.isArray(p) && p.length === 3 && [p[0],p[1],p[2]].every(Number.isFinite)
const length = (v: XYZ) => Math.hypot(...v)
const delta = (a: XYZ, b: XYZ): XYZ => [b[0]-a[0], b[1]-a[1], b[2]-a[2]]
const dot = (a: XYZ, b: XYZ) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
const cross = (a: XYZ, b: XYZ): XYZ =>
  [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]

export function validateSurface(s: AnalyticSurface | null) {
  if (s === null) return
  if (s && (s.kind === 'plane' || (s.radiusM > 0 && Number.isFinite(s.radiusM)))) {
    if (s.kind === 'sphere' && point(s.centerM)) return
    if ((s.kind === 'plane' || s.kind === 'cylinder') && point(s.originM) && point(s.direction)
        && Math.abs(length(s.direction) - 1) <= 1e-12) return
  }
  throw Error('Invalid analytic surface')
}

function compare(a: AnalyticSurface, b: AnalyticSurface): ReferenceComparison {
  if (a.kind === 'sphere') {
    if (b.kind === 'sphere') return { reference: 'centers', spacingM: length(delta(a.centerM, b.centerM)) }
    const d = delta(a.centerM, b.originM)
    return b.kind === 'plane'
      ? { reference: 'center-plane', spacingM: Math.abs(dot(d, b.direction)) }
      : { reference: 'center-axis', spacingM: length(cross(d, b.direction)) }
  }
  if (b.kind === 'sphere') return compare(b, a)
  const d = delta(a.originM, b.originM)
  const normal = cross(a.direction, b.direction)
  const sine = length(normal), cosine = Math.abs(dot(a.direction, b.direction))
  // Only expose a constant offset to a plane when parallel to numerical precision.
  const parallel = 32 * Number.EPSILON
  if (a.kind !== b.kind) {
    const plane = a.kind === 'plane' ? a : b
    return { reference: 'axis-plane', angleRad: Math.atan2(cosine, sine),
      spacingM: cosine <= parallel ? Math.abs(dot(d, plane.direction)) : undefined }
  }
  const angleRad = Math.atan2(sine, cosine)
  if (a.kind === 'plane') return { reference: 'planes', angleRad,
    spacingM: sine <= parallel ? Math.abs(dot(d, a.direction)) : undefined }
  // Near-parallel skew axes have an ill-conditioned common normal.
  const spacingM = sine <= parallel ? length(cross(d, a.direction))
    : sine > 1e-8 ? Math.abs(dot(d, normal)) / sine : undefined
  return { reference: 'axes', angleRad, spacingM }
}

export function compareSurfaces(a: AnalyticSurface | null, b: AnalyticSurface | null) {
  validateSurface(a)
  validateSurface(b)
  if (!a || !b) return
  const result = compare(a, b)
  if (result.spacingM !== undefined && !Number.isFinite(result.spacingM)) throw Error('Invalid reference spacing')
  return result
}
