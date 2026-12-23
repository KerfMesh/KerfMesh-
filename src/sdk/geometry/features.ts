import { Line3, Plane, Triangle, Vector3 } from 'three'
import { closest, type Primitive } from './closest'
import { analyze, describe, type Analysis } from './projection'
import { meshMeasures } from '../feature-dimensions'
import { circleAt } from './circle'

import type { Snap as Kind, XYZ, AngleReference } from '../contracts'
export type { Snap as Kind, XYZ } from '../contracts'
export type Pick = { locate?:XYZ; kind: Kind; point: XYZ; index: number; positions?: Float32Array; normal?: XYZ; triangle?: XYZ[] }
export type Request = { a: Pick; b: Pick; cut?: { normal: XYZ; constant: number } }
export type Result = { pairLinks?:import('../feature-dimensions').PairLinks; ends: [XYZ, XYZ]; angle?: number; angleReference?:AngleReference; lines: XYZ[]; analysis: Analysis } | { error: string }
export type Shape = { pieces: Primitive[]; direction?: Vector3; outline?: Line3[]; circle?: { radius: number; residual: number } }
type Resolver = (pick: Pick, plane?: Plane) => Shape

function triangle(data: Float32Array, i: number): Primitive {
  return [0,3,6].map(offset => new Vector3().fromArray(data,i * 9 + offset))
}

function cross(a: Vector3, b: Vector3, da: number, db: number): Vector3 {
  return a.clone().lerp(b, da / (da - db))
}

// Clip before comparing. An open section never generates a cap.
function append(dst: Primitive[], vertices: Primitive, plane?: Plane): void {
  let polygon = vertices
  if (plane) {
    polygon = []
    for (let i = 0; i < 3; i++) {
      const a = vertices[i], b = vertices[(i+1)%3]
      const da = plane.distanceToPoint(a), db = plane.distanceToPoint(b)
      if (da >= 0) polygon.push(a)
      if (da * db < 0) polygon.push(cross(a,b,da,db))
    }
  }
  for (let i = 2; i < polygon.length; i++) {
    const tri = [polygon[0],polygon[i-1],polygon[i]]
    if (new Triangle(tri[0],tri[1],tri[2]).getArea() > 0) dst.push(tri)
  }
}

const part: Resolver = ({ positions }, plane) => {
  if (!positions) throw Error('Missing part geometry.')
  const pieces: Primitive[] = []
  for (let i = 0; i < positions.length / 9; i++) append(pieces,triangle(positions,i),plane)
  return { pieces }
}

function key(a: Vector3, b: Vector3): string {
  const x = a.toArray().join(','), y = b.toArray().join(',')
  return x < y ? x + '|' + y : y + '|' + x
}

function sides(p: Primitive): [Vector3,Vector3][] {
  return [[p[0],p[1]], [p[1],p[2]], [p[2],p[0]]]
}

// Weld exact shared endpoints. Compare every candidate to the seed to avoid drift over curves.
function patch(data: Float32Array, seed: number) {
  const [a,b,c] = triangle(data,seed)
  const plane = new Plane().setFromCoplanarPoints(a,b,c)
  if (!plane.normal.lengthSq()) throw Error('Pick a non-degenerate triangle.')
  const tolerance = Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a)) * 1e-5
  const adjacency = new Map<string,number[]>()
  for (let i = 0; i < data.length / 9; i++) {
    const p = triangle(data,i)
    if (p.some(v => Math.abs(plane.distanceToPoint(v)) > tolerance)) continue
    const normal = Triangle.getNormal(p[0],p[1],p[2],new Vector3())
    if (Math.abs(plane.normal.dot(normal)) < 1 - 1e-8) continue
    for (const [x,y] of sides(p)) {
      const k = key(x,y)
      const indices = adjacency.get(k)
      if (indices) indices.push(i)
      else adjacency.set(k,[i])
    }
  }
  const connected = new Set([seed])
  const boundary: Line3[] = []
  for (const i of connected) {
    for (const [x,y] of sides(triangle(data,i))) {
      const adjacent = adjacency.get(key(x,y)) ?? []
      if (adjacent.length === 1) boundary.push(new Line3(x,y))
      for (const j of adjacent) connected.add(j)
    }
  }
  return { connected, boundary, normal: plane.normal }
}

const face: Resolver = ({ positions, index }, plane) => {
  if (!positions) throw Error('Missing face geometry.')
  const { connected, normal, boundary } = patch(positions,index)
  const pieces: Primitive[] = []
  for (const i of connected) append(pieces,triangle(positions,i),plane)
  return { pieces, direction: normal, outline: boundary }
}

const edge: Resolver = ({ positions, index, point, locate }, plane) => {
  if (!positions) throw Error('Missing edge geometry.')
  const hit = new Vector3().fromArray(locate??point)
  let best: Line3 | undefined, gap = Infinity
  for (const line of patch(positions,index).boundary) {
    if (plane) {
      const a = plane.distanceToPoint(line.start), b = plane.distanceToPoint(line.end)
      if (a < 0 && b < 0) continue
      if (a < 0 || b < 0) {
        const end = cross(line.start,line.end,a,b)
        if (a < 0) line.start = end
        else line.end = end
      }
    }
    if (!line.distanceSq()) continue
    const distance = line.closestPointToPoint(hit,true,new Vector3()).distanceToSquared(hit)
    if (distance < gap) { best = line; gap = distance }
  }
  if (!best) throw Error('No retained boundary edge. Try another face.')
  return { pieces: [[best.start,best.end]], direction: best.delta(new Vector3()).normalize(), outline: [best] }
}

const midpoint: Resolver = (pick,plane) => {
  const shape = edge(pick,plane)
  shape.pieces = [[shape.outline![0].getCenter(new Vector3())]]
  return shape
}
const circle: Resolver = ({positions,index,point},plane) => {
  if (!positions) throw Error('Missing rim geometry.')
  const { boundary,normal } = patch(positions,index)
  return circleAt(boundary,new Vector3(...point),normal,plane)
}
const point: Resolver = pick => ({ pieces: [[new Vector3().fromArray(pick.point)]] })
const resolvers: Record<Kind,Resolver> = { surface: point, vertex: point, edge, face, part, midpoint, circle }

function segments(shape: Shape, plane?: Plane): XYZ[] {
  const lines = shape.outline ?? []
  const vertices: XYZ[] = []
  if (lines.length > 2048) return vertices
  for (const { start, end } of lines) {
    const a = plane?.distanceToPoint(start) ?? 0, b = plane?.distanceToPoint(end) ?? 0
    if (a < 0 && b < 0) continue
    vertices.push((a < 0 ? cross(start,end,a,b) : start).toArray(),
      (b < 0 ? cross(start,end,a,b) : end).toArray())
  }
  return vertices
}

/** Return the retained outline of the chosen mesh patch or segment for visual feedback. */
export function outline(pick: Pick, cut?: Request['cut']): XYZ[] {
  return preview(pick,cut).outline
}

/** Resolve one measurement feature while the second pick is pending. */
export function preview(pick: Pick, cut?: Request['cut']) {
  const plane = cut && new Plane(new Vector3(...cut.normal),cut.constant)
  const shape = resolvers[pick.kind](pick,plane)
  const info = describe(pick,shape)
  // Keep the measurement even when the display outline exceeds the line budget.
  const segment = shape.outline?.[0]
  const choices = meshMeasures(pick.kind,info,segment ? [segment.start.toArray(),segment.end.toArray()] : [])
  return { outline: segments(shape,plane), info, choices }
}

/** Compare finite features in model metres. Like edges or faces also give an unsigned acute angle. */
export function evaluate({ a,b,cut }: Request, capture?:(a:XYZ[],b:XYZ[])=>void): Result {
  const plane = cut && new Plane(new Vector3(...cut.normal),cut.constant)
  const left = resolvers[a.kind](a,plane), right = resolvers[b.kind](b,plane)
  const pair = closest(left.pieces,right.pieces)
  const isLine = (p: Pick) => p.kind === 'edge' || p.kind === 'midpoint'
  let angle: number | undefined, angleReference:AngleReference|undefined
  if (left.direction && right.direction) {
    angle = Math.acos(Math.min(1, Math.abs(left.direction.dot(right.direction)))) * 180 / Math.PI
    const mixed=isLine(a)!==isLine(b)
    if (mixed) angle = 90 - angle
    const x=left.direction.toArray(),y=right.direction.toArray()
    angleReference={kind:mixed?'line-plane':isLine(a)?'lines':'planes',
      directions:mixed && isLine(b)?[y,x]:[x,y]}
  }
  const first=segments(left,plane), second=segments(right,plane)
  capture?.(first,second)
  const lines = first.concat(second)
  return { ends: [pair.a.toArray(),pair.b.toArray()], angle, angleReference, lines, analysis: analyze(a,b,left,right,plane) }
}
