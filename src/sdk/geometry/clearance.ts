import { Triangle, Vector3 } from 'three'
import type { Part, XYZ } from '../contracts'
import { jointTransform } from '../joint-display'
import { jointPoses, maxFollowers, type MotionStudy } from '../../lib/motion'
import { closest, type Primitive } from './closest'

export type PartPair = readonly [string, string]
export interface ClearanceReport {
  pair: PartPair
  gapM: number
  ends: [XYZ, XYZ]
  status: 'gap' | 'contact' | 'crossing'
  source: 'mesh'
}
type Surface = Pick<Part, 'id' | 'positions'>
export interface ClearanceQuery extends SurfaceQuery { study: MotionStudy }
export interface SurfaceQuery {
  visible: string[]
  surfaces: Surface[]
  pairs: readonly PartPair[]
}

// Numerical floor in metres. This is not a manufacturing tolerance.
const epsilon = 1e-9

/** Intersect a triangle with a plane cutting strictly through its interior. */
function section(tri: Primitive, origin: Vector3, normal: Vector3) {
  const distances = tri.map(v => v.clone().sub(origin).dot(normal))
  if (Math.min(...distances) >= -epsilon || Math.max(...distances) <= epsilon) return
  const ends: Vector3[] = []
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3
    const a = distances[i], b = distances[j]
    if (a === 0) ends.push(tri[i])
    else if (a * b < 0) ends.push(tri[i].clone().lerp(tri[j], a / (a - b)))
  }
  return ends
}

/** The common line must have positive overlap inside both triangles. */
function transverse(a: Primitive, b: Primitive) {
  const left = section(a, b[0], Triangle.getNormal(b[0],b[1],b[2],new Vector3()))
  if (!left) return
  const right = section(b, a[0], Triangle.getNormal(a[0],a[1],a[2],new Vector3()))
  if (!right) return
  const [origin,end] = left
  const axis = end.clone().sub(origin)
  const length = axis.length()
  if (length <= epsilon) return
  axis.normalize()
  const [x,y] = right.map(p => p.clone().sub(origin).dot(axis))
  const start = Math.max(0, Math.min(x,y))
  const stop = Math.min(length, Math.max(x,y))
  if (stop - start > epsilon) return origin.clone().addScaledVector(axis, (start + stop) / 2)
}

/** Limit both the transferred buffers and the number of searches before starting work. */
export function surfaceQuery(parts: readonly Surface[], pairs: readonly PartPair[]): SurfaceQuery {
  if (!pairs.length || pairs.length > maxFollowers) throw Error('Choose one to twelve pairs.')
  const visible = parts.map(part => part.id)
  if (new Set(visible).size !== parts.length) throw Error('Duplicate occurrence.')
  const wanted = new Set<string>()
  for (const [a,b] of pairs) {
    if (a === b || !visible.includes(a) || !visible.includes(b)) throw Error('Choose two different visible parts.')
    wanted.add(a)
    wanted.add(b)
  }
  const surfaces = parts.filter(part => wanted.has(part.id)).map(({id,positions}) => ({id,positions}))
  let count = 0
  for (const {positions} of surfaces) {
    if (!(positions instanceof Float32Array) || !positions.length || positions.length % 9)
      throw Error('Missing or invalid mesh data.')
    count += positions.length / 9
  }
  if (count > 100000) throw Error('Check a smaller pair. The selected meshes exceed 100,000 triangles.')
  return { pairs, visible, surfaces }
}

export function clearanceQuery(parts:readonly Surface[],study:MotionStudy,pairs:readonly PartPair[]):ClearanceQuery {
  return {...surfaceQuery(parts,pairs),study}
}

/** Validate the query and prepare world-space triangles at the requested pose. */
export function placedTriangles(query: ClearanceQuery | SurfaceQuery) {
  const {visible,surfaces,pairs}=query
  // Revalidate transferred requests and direct SDK calls at the compute boundary.
  const selected = surfaceQuery(surfaces,pairs).surfaces
  const ids = new Set(visible)
  if (selected.some(s => !ids.has(s.id))) throw Error('Selected part is hidden.')
  const poses = 'study' in query
    ? new Map(jointPoses(query.study, ids).map(pose => [pose.partId, jointTransform(pose)])) : undefined
  const triangles = new Map<string, Primitive[]>()
  for (const {id,positions} of selected) {
    if (!positions.every(Number.isFinite)) throw Error('Invalid mesh coordinates.')
    const transform = poses?.get(id)
    const pieces: Primitive[] = []
    for (let i = 0; i < positions.length; i += 9) {
      const tri = [0,3,6].map(offset => {
        const p = new Vector3().fromArray(positions, i + offset)
        return transform ? p.applyQuaternion(transform.rotation).add(transform.position) : p
      })
      if (new Triangle(tri[0],tri[1],tri[2]).getArea() > 0) pieces.push(tri)
    }
    if (!pieces.length) throw Error('No usable triangles on a selected part.')
    triangles.set(id, pieces)
  }
  return triangles
}

/** Single-pose surface estimates. Does not establish containment or solid penetration. */
export function meshClearance(query: ClearanceQuery | SurfaceQuery): ClearanceReport[] {
  const triangles = placedTriangles(query)
  return query.pairs.map(pair => {
    const hit = closest(triangles.get(pair[0])!, triangles.get(pair[1])!, transverse)
    const gapM = Math.sqrt(hit.squared)
    return { pair, source:'mesh', ends:[hit.a.toArray(),hit.b.toArray()], gapM,
      status: hit.crossing ? 'crossing' : gapM <= epsilon ? 'contact' : 'gap' }
  })
}
