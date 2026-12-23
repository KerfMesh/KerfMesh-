import { Quaternion, Vector3 } from 'three'
import { jointPoses, type JointPose } from '../../lib/motion'
import type { XYZ } from '../contracts'
import { placedTriangles, type ClearanceQuery, type ClearanceReport } from './clearance'
import { closest, Node, type Primitive } from './closest'

export type RotationSweep =
  | { status: 'stationary' | 'separated' | 'uncertain' }
  | { status: 'contact'; angleRad: number; ends: [XYZ, XYZ] }

type Body = { triangles: Primitive[]; pivot: Vector3; axis: Vector3; rate: number; radius: number }
type Span = { from: number; to: number }
type Budget = { faces: number; candidates: number }
const guard = 1e-11
const tolerance = 1e-9
const exhausted = Symbol('Unresolved rotation')

function body(triangles: Primitive[], pose?: JointPose): Body {
  const pivot = new Vector3(...(pose?.originM ?? [0,0,0]))
  const axis = new Vector3(...(pose?.direction ?? [0,0,1])).normalize()
  let radius = 0
  const v = new Vector3()
  for (const tri of triangles) for (const p of tri) {
    if (p.length() > 1000 || pivot.length() > 1000) throw exhausted
    radius = Math.max(radius, v.subVectors(p,pivot).cross(axis).length())
  }
  return {triangles, pivot, axis, rate:pose?.angleRad ?? 0, radius}
}

function rotate(b: Body, radians: number) {
  const q = new Quaternion().setFromAxisAngle(b.axis, radians * b.rate)
  return (p: Vector3) => b.rate ? p.clone().sub(b.pivot).applyQuaternion(q).add(b.pivot) : p
}

// Each six-point primitive holds the triangle at the two ends of a short arc.
function bounds(b: Body, span: Span) {
  const start = rotate(b,span.from), end = rotate(b,span.to)
  return new Node(b.triangles.map(tri => [...tri.map(start), ...tri.map(end)]))
}

function split(tri: Primitive, mid: (p: Vector3) => Vector3) {
  const start = tri.slice(0,3), center = start.map(mid)
  return [[...start,...center],[...center,...tri.slice(3)]]
}

function edges([a,b,c]: Primitive) {
  return [b.clone().sub(a), c.clone().sub(b), a.clone().sub(c)]
}

function gap(a: Primitive,b: Primitive,i: number,axis: Vector3) {
  const p = a[i].dot(axis), q = a[i+1].dot(axis), r = a[i+2].dot(axis)
  const x = b[i].dot(axis), y = b[i+1].dot(axis), z = b[i+2].dot(axis)
  return Math.min(x,y,z) - Math.max(p,q,r)
}

// If the same axis separates both endpoint pairs in the same direction,
// it separates the linear interpolants too. Add a bound for both arc errors.
function separated(a: Primitive, b: Primitive, margin: number) {
  function away(axis: Vector3) {
    const pad = margin * axis.length()
    return (gap(a,b,0,axis) > pad && gap(a,b,3,axis) > pad)
      || (gap(b,a,0,axis) > pad && gap(b,a,3,axis) > pad)
  }
  const x = edges(a), y = edges(b)
  const n = x[0].clone().cross(x[1]), m = y[0].clone().cross(y[1])
  if (away(n) || away(m)) return true
  const axis = new Vector3()
  for (const u of x) {
    if (away(axis.crossVectors(n,u))) return true
    for (const v of y) if (away(axis.crossVectors(u,v))) return true
  }
  return y.some(v => away(axis.crossVectors(m,v)))
}

function search(a: Body,b: Body,span: Span,budget: Budget): RotationSweep {
  const delta = span.to - span.from
  const count = Math.max(1, Math.ceil(Math.abs(delta) * Math.max(Math.abs(a.rate),Math.abs(b.rate)) / 0.12))
  if (count > 512) throw exhausted
  const speed = a.radius * Math.abs(a.rate) + b.radius * Math.abs(b.rate)
  // Reject ranges whose large absolute angles could lose the projection guard.
  if (speed * Math.max(Math.abs(span.from),Math.abs(span.to)) > 1000) throw exhausted
  const acceleration = a.radius * a.rate ** 2 + b.radius * b.rate ** 2
  // Linear interpolation error <= max |x''| * h² / 8 on any interval.
  const margin = (h: number) => guard + acceleration * h * h / 8
  let best: Extract<RotationSweep,{status:'contact'}> | undefined
  const past = (from: number) => best && (from - best.angleRad) * Math.sign(delta) >= 0

  function refine(left: Primitive,right: Primitive,from: number,to: number): void {
    if (past(from)) return
    if (--budget.candidates < 0) throw exhausted
    const h = to - from
    if (separated(left,right,margin(h))) return
    if (Math.abs(h) * speed <= tolerance / 2 && Math.abs(h) <= 1e-8) {
      const hit = closest([left.slice(0,3)],[right.slice(0,3)])
      if (hit.squared > tolerance ** 2) throw exhausted
      best = {status:'contact',angleRad:from,ends:[hit.a.toArray(),hit.b.toArray()]}
      return
    }
    const mid = from + h / 2
    if (mid === from || mid === to) throw exhausted
    const [a0,a1] = split(left,rotate(a,h/2))
    const [b0,b1] = split(right,rotate(b,h/2))
    refine(a0,b0,from,mid)
    refine(a1,b1,mid,to)
  }

  function visit(left: Node,right: Node,chunk: Span,pad: number): void {
    for (const k of ['x','y','z'] as const) {
      if (left.box.max[k] + pad < right.box.min[k] || right.box.max[k] + pad < left.box.min[k]) return
    }
    if (Math.max(left.shapes.length,right.shapes.length) <= 3) {
      for (const x of left.shapes) for (const y of right.shapes) refine(x,y,chunk.from,chunk.to)
    } else if (left.shapes.length >= right.shapes.length) {
      for (const child of left.split()) visit(child,right,chunk,pad)
    } else {
      for (const child of right.split()) visit(left,child,chunk,pad)
    }
  }

  let from = span.from
  for (let i = 1; i <= count; ++i) {
    budget.faces -= a.triangles.length + b.triangles.length
    if (budget.faces < 0) throw exhausted
    const to = i === count ? span.to : span.from + delta * (i / count)
    const chunk = {from,to}
    visit(bounds(a,chunk),bounds(b,chunk),chunk,margin(to-from))
    if (best) return best
    from = to
  }
  return {status:'separated'}
}

/** Rates are signed radians per driver radian, including all upstream links. */
export function sweepRotations(query: ClearanceQuery, endRad: number, initial: ClearanceReport[]): RotationSweep[] {
  const {study} = query
  if (study.kind !== 'revolute') throw Error('Rotation required.')
  const rates = jointPoses({...study,angleRad:1},new Set(query.visible))
  const rest = placedTriangles({...query,study:{...study,angleRad:0}})
  const budget = {faces:1_000_000, candidates:2_000_000}
  const bodies = new Map<string,Body>()
  function get(id: string) {
    if (!bodies.has(id)) bodies.set(id,body(rest.get(id)!,rates.find(p => p.partId === id)))
    return bodies.get(id)!
  }
  return query.pairs.map(([left,right],i): RotationSweep => {
    try {
      const a = get(left), b = get(right)
      if (!a.rate && !b.rate) return {status:'stationary'}
      if (initial[i].status !== 'gap')
        return {status:'contact',angleRad:study.angleRad,ends:initial[i].ends}
      return search(a,b,{from:study.angleRad,to:endRad},budget)
    } catch (error) {
      if (error !== exhausted) throw error
      return {status:'uncertain'}
    }
  })
}
