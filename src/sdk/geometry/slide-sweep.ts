import { Vector3 } from 'three'
import type { XYZ } from '../contracts'
import { placedTriangles, type ClearanceQuery } from './clearance'
import { closest, Node, type Primitive } from './closest'

export type SlideSweep =
  | { status: 'stationary' | 'separated' | 'uncertain' }
  | { status: 'contact'; distanceM: number; ends: [XYZ, XYZ] }

type Interval = { enter: number; exit: number }
type Hit = { fraction: number; moving: Primitive; fixed: Primitive }

// Clip the fraction of the slide where two closed projections overlap.
// Padding guards rounding in the projections. Confirm the actual 3D witness below.
const padding = 1e-12
function clip(span: Interval, low: number, high: number, speed: number) {
  if (speed === 0) return low <= padding && high >= -padding
  const a = (low - padding) / speed
  const b = (high + padding) / speed
  span.enter = Math.max(span.enter, Math.min(a,b))
  span.exit = Math.min(span.exit, Math.max(a,b))
  return span.enter <= span.exit
}

function edges([a,b,c]: Primitive) {
  return [b.clone().sub(a), c.clone().sub(b), a.clone().sub(c)]
}

/** With translation only, the separating axes are constant throughout the slide. */
function entry(a: Primitive, b: Primitive, travel: Vector3, limit: number) {
  const span = {enter:0, exit:limit}
  const left = edges(a), right = edges(b)
  const n = left[0].clone().cross(left[1]), m = right[0].clone().cross(right[1])
  function overlaps(axis: Vector3) {
    if (!axis.lengthSq()) return true
    axis.normalize()
    const p = a.map(v => v.dot(axis)), q = b.map(v => v.dot(axis))
    return clip(span, Math.min(...q) - Math.max(...p), Math.max(...q) - Math.min(...p), travel.dot(axis))
  }
  if (!overlaps(n) || !overlaps(m)) return
  // In-plane edge normals also separate disjoint coplanar triangles.
  for (const x of left) {
    if (!overlaps(n.clone().cross(x))) return
    for (const y of right) if (!overlaps(x.clone().cross(y))) return
  }
  for (const y of right) if (!overlaps(m.clone().cross(y))) return
  return span.enter
}

function firstHit(moving: Node, fixed: Node, travel: Vector3) {
  let best: Hit | undefined
  function visit(a: Node, b: Node) {
    if (best?.fraction === 0) return
    const span = {enter:0, exit:best?.fraction ?? 1}
    for (const k of ['x','y','z'] as const) {
      if (!clip(span, b.box.min[k] - a.box.max[k], b.box.max[k] - a.box.min[k], travel[k])) return
    }
    if (Math.max(a.shapes.length,b.shapes.length) <= 4) {
      for (const x of a.shapes) for (const y of b.shapes) {
        const fraction = entry(x,y,travel,best?.fraction ?? 1)
        if (fraction !== undefined) best = {fraction,moving:x,fixed:y}
      }
    } else if (a.shapes.length >= b.shapes.length) {
      for (const child of a.split()) visit(child,b)
    } else {
      for (const child of b.split()) visit(a,child)
    }
  }
  visit(moving,fixed)
  return best
}

/** Start triangles are already placed. Only the driver translates. */
export function sweepSlides(query: ClearanceQuery, endM: number): SlideSweep[] {
  const {study} = query
  if (study.kind !== 'prismatic') throw Error('Slide required.')
  const triangles = placedTriangles(query)
  const roots = new Map<string, Node>()
  function root(id: string) {
    if (!roots.has(id)) roots.set(id,new Node(triangles.get(id)!))
    return roots.get(id)!
  }
  const driver = study.frame.partId
  const delta = endM - study.distanceM
  const travel = new Vector3(...study.frame.direction).normalize().multiplyScalar(delta)
  return query.pairs.map(([a,b]): SlideSweep => {
    if (a !== driver && b !== driver) return {status:'stationary'}
    const moving = root(driver), fixed = root(a === driver ? b : a)
    // Avoid a confident answer if projection roundoff could exceed the guard.
    for (const {box} of [moving,fixed])
      if (Math.max(box.min.length(),box.max.length()) > 1000) return {status:'uncertain'}
    const hit = firstHit(moving,fixed,travel)
    if (!hit) return {status:'separated'}
    const moved = hit.moving.map(v => v.clone().addScaledVector(travel,hit.fraction))
    const witness = closest([moved],[hit.fixed])
    if (witness.squared > 1e-18) return {status:'uncertain'}
    const p = witness.a.toArray(), q = witness.b.toArray()
    return {status:'contact', distanceM:study.distanceM + delta * hit.fraction,
      ends:a === driver ? [p,q] : [q,p]}
  })
}
