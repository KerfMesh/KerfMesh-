import { Line3, Plane, Triangle, Vector3 } from 'three'
import type { Pick, Shape, XYZ } from './features'

export type FeatureInfo = {
  anchor: XYZ
  length?: number
  area?: number
  radius?: number
  residual?: number
}
export type Projection = {
  name: string
  ends?: [XYZ, XYZ]
  facetBase?: XYZ
  extended?: boolean
  explanation?: string
}
export type Analysis = {
  features: [FeatureInfo, FeatureInfo]
  toA: Projection
  toB: Projection
  common?: Projection
}

const point = (v: XYZ) => new Vector3(...v)
const asTriangle = (vertices: Vector3[]) => new Triangle(vertices[0],vertices[1],vertices[2])

// A tree pick has no cursor. Resolve the bounding-box centre onto retained skin.
function treeAnchor(shape: Shape, centre: Vector3): Vector3 {
  let best = Infinity
  const result = new Vector3(), q = new Vector3()
  for (const vertices of shape.pieces) {
    asTriangle(vertices).closestPointToPoint(centre,q)
    const distance = q.distanceToSquared(centre)
    if (distance < best) {
      best = distance
      result.copy(q)
    }
  }
  if (!Number.isFinite(best)) throw Error('This part is outside the section.')
  return result
}

/** Describe a resolved feature. All lengths use metres, all areas square metres. */
export function describe(pick: Pick, shape: Shape): FeatureInfo {
  const anchor = point(pick.point)
  if (pick.kind === 'part' && pick.index < 0) anchor.copy(treeAnchor(shape,anchor))
  if (pick.kind === 'edge') shape.outline![0].closestPointToPoint(anchor,true,anchor)
  if (pick.kind === 'circle' || pick.kind === 'midpoint') anchor.copy(shape.pieces[0][0])
  const info: FeatureInfo = { anchor: anchor.toArray() }
  if (pick.kind === 'edge' || pick.kind === 'midpoint') info.length = shape.outline![0].distance()
  if (pick.kind === 'face' || pick.kind === 'part')
    info.area = shape.pieces.reduce((sum,p) => sum + asTriangle(p).getArea(),0)
  if (shape.circle) Object.assign(info,shape.circle)
  return info
}

// For a part there is no global normal. Search only projections inside retained facets.
function toPart(p: Vector3, shape: Shape, origin: XYZ): Projection {
  const q = new Vector3(), plane = new Plane(), tri = new Triangle()
  let best = Infinity, selected: Plane | undefined
  for (const vertices of shape.pieces) {
    tri.set(vertices[0],vertices[1],vertices[2])
    tri.getPlane(plane).projectPoint(p,q)
    const d = q.distanceToSquared(p)
    if (d < best && tri.containsPoint(q)) {
      best = d
      selected = plane.clone()
    }
  }
  const name = 'Nearest facet normal'
  if (!selected) return { name, explanation: 'No perpendicular lands on the retained part.' }
  return { name, ends: [p.toArray(), selected.projectPoint(p,q).toArray()],
    facetBase: selected.projectPoint(point(origin),q).toArray() }
}

function planeName(ref: Pick): string {
  if (ref.kind === 'vertex') return 'Picked triangle at vertex'
  if (ref.kind === 'circle') return 'Rim plane'
  if (ref.kind === 'face') return 'Face plane'
  return 'Surface triangle plane'
}

function project(p: Vector3, ref: Pick, shape: Shape, origin: XYZ, cut?: Plane): Projection {
  if (ref.kind === 'part') return toPart(p,shape,origin)
  if (ref.kind === 'edge' || ref.kind === 'midpoint') {
    const line = shape.outline![0]
    const t = line.closestPointToPointParameter(p,false)
    const q = line.at(t,new Vector3())
    return { name: 'Edge line', ends: [p.toArray(),q.toArray()], extended: t < -1e-8 || t > 1+1e-8 }
  }
  const n = shape.direction ?? (ref.normal && point(ref.normal))
  const name = planeName(ref)
  if (!n || !n.lengthSq()) return {name, explanation: 'Pick a triangle with a defined normal.'}
  const plane = new Plane().setFromNormalAndCoplanarPoint(n.clone().normalize(),point(origin))
  const q = plane.projectPoint(p,new Vector3())
  const extended = ref.kind === 'face' ? !shape.pieces.some(v => asTriangle(v).containsPoint(q))
    : !!ref.triangle && ((cut?.distanceToPoint(q) ?? 0) < -1e-10 || !asTriangle(ref.triangle.map(point)).containsPoint(q))
  return { name, ends: [p.toArray(),q.toArray()], extended }
}

function commonNormal(a: Line3,b: Line3,anchor: XYZ): Projection {
  const u = a.delta(new Vector3()), v = b.delta(new Vector3())
  const cross = u.clone().cross(v)
  const d = b.start.clone().sub(a.start)
  const det = cross.lengthSq()
  const parallel = det <= 1e-24 * u.lengthSq() * v.lengthSq()
  const s = parallel ? a.closestPointToPointParameter(point(anchor),true) : d.clone().cross(v).dot(cross)/det
  const x = a.at(s,new Vector3())
  const t = parallel ? b.closestPointToPointParameter(x,false) : d.cross(u).dot(cross)/det
  return { name: 'Common normal', ends: [x.toArray(),b.at(t,new Vector3()).toArray()],
    extended: [s,t].some(f => f < -1e-8 || f > 1+1e-8) }
}

/** Project in both directions without clamping an extended perpendicular to a boundary. */
export function analyze(a: Pick,b: Pick,left: Shape,right: Shape,cut?: Plane): Analysis {
  const x = describe(a,left), y = describe(b,right)
  const toA = project(point(y.anchor),a,left,x.anchor,cut)
  toA.ends?.reverse()
  const toB = project(point(x.anchor),b,right,y.anchor,cut)
  const line = (p: Pick) => p.kind === 'edge' || p.kind === 'midpoint'
  const common = line(a) && line(b) ? commonNormal(left.outline![0],right.outline![0],x.anchor) : undefined
  return { features: [x,y], toA, toB, common }
}
