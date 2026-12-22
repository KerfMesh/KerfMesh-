import { Box3, Line3, Ray, Triangle, Vector3 } from 'three'

// One, two or three vertices represent a point, finite segment or triangle.
export type Primitive = Vector3[]
export type Pair = { a: Vector3; b: Vector3; squared: number; crossing?: true }
type Candidate = (a: Vector3, b: Vector3) => void

function edges(p: Primitive): Line3[] {
  if (p.length === 1) return []
  const [a, b, c] = p
  return c ? [new Line3(a,b), new Line3(b,c), new Line3(c,a)] : [new Line3(a,b)]
}

function project(point: Vector3, shape: Primitive): Vector3 {
  const [a, b, c] = shape
  if (!b) return a
  if (!c) return new Line3(a,b).closestPointToPoint(point, true, new Vector3())
  return new Triangle(a,b,c).closestPointToPoint(point, new Vector3())
}

// Endpoint minima are covered by vertex projections. Check the common perpendicular too.
function interior(x: Line3, y: Line3, offer: Candidate): void {
  const u = x.delta(new Vector3()), v = y.delta(new Vector3())
  const n = u.clone().cross(v)
  const det = n.lengthSq()
  if (!det) return
  const delta = y.start.clone().sub(x.start)
  const s = delta.clone().cross(v).dot(n) / det
  const t = delta.cross(u).dot(n) / det
  if (s >= 0 && s <= 1 && t >= 0 && t <= 1)
    offer(x.at(s, new Vector3()), y.at(t, new Vector3()))
}

function pierces(edge: Line3, tri: Primitive, offer: Candidate): void {
  if (tri.length !== 3) return
  const direction = edge.delta(new Vector3()).normalize()
  const p = new Ray(edge.start, direction).intersectTriangle(tri[0], tri[1], tri[2], false, new Vector3())
  if (p && p.distanceToSquared(edge.start) <= edge.distanceSq()) offer(p,p)
}

function compare(a: Primitive, b: Primitive, offer: Candidate): void {
  for (const p of a) offer(p, project(p,b))
  for (const q of b) offer(project(q,a), q)
  const left = edges(a), right = edges(b)
  for (const x of left) {
    pierces(x, b, offer)
    for (const y of right) interior(x,y,offer)
  }
  for (const y of right) pierces(y, a, offer)
}

function lowerBound(a: Box3, b: Box3): number {
  let d = 0
  for (const k of ['x','y','z'] as const)
    d += Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k]) ** 2
  return d
}

export class Node {
  box = new Box3()
  children?: Node[]
  constructor(readonly shapes: Primitive[]) {
    for (const p of shapes) for (const v of p) this.box.expandByPoint(v)
  }
  split(): Node[] {
    if (this.children) return this.children
    const s = this.box.getSize(new Vector3())
    const axis = s.x >= s.y && s.x >= s.z ? 'x' : s.y >= s.z ? 'y' : 'z'
    const mid = this.box.getCenter(new Vector3())[axis]
    const left: Primitive[] = [], right: Primitive[] = []
    for (const p of this.shapes) {
      const center = p.reduce((n,v) => n + v[axis], 0) / p.length
      if (center < mid) left.push(p)
      else right.push(p)
    }
    const half = this.shapes.length >> 1
    const groups = Math.min(left.length, right.length) < half / 4
      ? [this.shapes.slice(0,half), this.shapes.slice(half)] : [left,right]
    return this.children = groups.map(g => new Node(g))
  }
}

/** Find the closest pair on two bounded mesh features, using lazy bounding-box pruning. */
export function closest(left: Primitive[], right: Primitive[],
  crossing?: (x: Primitive, y: Primitive) => Vector3 | undefined): Pair {
  const best: Pair = { a: new Vector3(), b: new Vector3(), squared: Infinity }
  const offer: Candidate = (p,q) => {
    const squared = p.distanceToSquared(q)
    if (squared < best.squared) {
      best.squared = squared
      best.a.copy(p)
      best.b.copy(q)
    }
  }
  function visit(a: Node, b: Node): void {
    // A first touch has zero distance but another overlapping leaf may cross.
    const boundSquared = lowerBound(a.box,b.box)
    if (best.crossing || (boundSquared >= best.squared && !(crossing && boundSquared === 0))) return
    if (Math.max(a.shapes.length,b.shapes.length) <= 4) {
      for (const x of a.shapes) for (const y of b.shapes) {
        if (best.squared !== 0) compare(x,y,offer)
        if (crossing && boundSquared === 0) {
          const hit = crossing(x,y)
          if (hit) {
            best.a.copy(hit)
            best.b.copy(hit)
            best.squared = 0
            best.crossing = true
            return
          }
        } else if (!crossing && best.squared === 0) return
      }
      return
    }
    const first = a.shapes.length >= b.shapes.length
    const pairs = (first ? a : b).split().map(n => first ? [n,b] : [a,n])
    const bound = ([x,y]: Node[]) => lowerBound(x.box,y.box)
    pairs.sort((x,y) => bound(x) - bound(y))
    for (const [x,y] of pairs) visit(x,y)
  }
  if (left.length && right.length) visit(new Node(left),new Node(right))
  if (!Number.isFinite(best.squared)) throw Error('No measurable surface on the retained side.')
  return best
}
