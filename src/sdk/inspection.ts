import { Plane, Vector3, type Box3, type Intersection, type Mesh, type Camera } from 'three'

export type { Kind as Snap } from './geometry/features'
export type Section = { axis: 'x' | 'y' | 'z'; fraction: number; flipped: boolean }
export type Anchor = { part: string; position: Vector3 }
export type Metric = 'minimum' | 'toA' | 'toB' | 'common'
export type Reading = {
  method?: Metric
  reference?: string
  common?: boolean
  extended?: boolean
  unavailable?: string
  features?: import('./geometry/projection').FeatureInfo[]
  deltaMM?: [number,number,number]
  triangle?: import('./geometry/dimension').DimensionTriangle & { screen: { x: number; y: number } }
  guides?: { x: number; y: number }[]
  markers: { x: number; y: number }[]
  mm?: number
  angle?: number
  outline?: string
  labels?: string[]
  calculating?: boolean
  error?: string
}

/** Position an axis-aligned cut within the assembled model. Keep the low side by default. */
export function sectionPlane(box: Box3, cut: Section) {
  const { axis, fraction, flipped } = cut
  const value = box.min[axis] + fraction * (box.max[axis] - box.min[axis])
  const normal = new Vector3()
  normal[axis] = flipped ? 1 : -1
  return new Plane(normal, -value * normal[axis])
}

/** Resolve a visible hit to its surface or the nearest retained corner of its triangle. */
export function anchorAt(hit: Intersection<Mesh>, snap: 'surface' | 'vertex', plane?: Plane): Anchor | undefined {
  const { point, object, face } = hit
  if (plane && plane.distanceToPoint(point) < 0) return
  if (snap === 'surface') return { part: object.name, position: point.clone() }
  if (!face) return
  let nearest: Vector3 | undefined
  for (const index of [face.a, face.b, face.c]) {
    const vertex = new Vector3().fromBufferAttribute(object.geometry.getAttribute('position'), index)
      .applyMatrix4(object.matrixWorld)
    if (plane && plane.distanceToPoint(vertex) < 0) continue
    if (!nearest || vertex.distanceToSquared(point) < nearest.distanceToSquared(point)) nearest = vertex
  }
  if (nearest) return { part: object.name, position: nearest }
}

/** Return viewport fractions for the overlay and a world-space straight-line distance in mm. */
export function reading(points: Anchor[], camera: Camera): Reading {
  const markers = points.map(({ position }) => {
    const p = position.clone().project(camera)
    return { x: (1 + p.x) / 2, y: (1 - p.y) / 2 }
  })
  const mm = points.length === 2 ? points[0].position.distanceTo(points[1].position) * 1000 : undefined
  return { markers, mm }
}
