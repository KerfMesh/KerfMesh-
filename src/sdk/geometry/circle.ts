import { Line3, type Plane, Vector3 } from 'three'
import type { Shape } from './features'

const key = (v: Vector3) => v.toArray().join(',')
const invalid = 'Pick a flat face beside a complete circular rim.'

function loopAt(lines: Line3[], hit: Vector3): Line3[] {
  const links = new Map<string,Line3[]>()
  let first: Line3 | undefined, gap = Infinity
  for (const line of lines) {
    for (const p of [line.start,line.end]) {
      const k = key(p)
      const list = links.get(k) ?? []
      list.push(line)
      links.set(k,list)
    }
    const d = line.closestPointToPoint(hit,true,new Vector3()).distanceToSquared(hit)
    if (d < gap) { first = line; gap = d }
  }
  if (!first) throw Error(invalid)
  const loop = new Set([first])
  for (const line of loop) {
    for (const p of [line.start,line.end]) {
      const adjacent = links.get(key(p))!
      if (adjacent.length !== 2) throw Error(invalid)
      for (const next of adjacent) loop.add(next)
    }
  }
  if (loop.size < 8) throw Error('A circular rim needs at least eight segments.')
  return [...loop]
}

function fit(samples: Vector3[], n: Vector3): Vector3 {
  const mean = samples.reduce((sum,v) => sum.add(v),new Vector3()).divideScalar(samples.length)
  const u = samples[0].clone().sub(mean).normalize()
  const v = n.clone().cross(u).normalize()
  let xx = 0, yy = 0, xy = 0, xs = 0, ys = 0
  for (const p of samples) {
    const delta = p.clone().sub(mean)
    const x = u.dot(delta), y = v.dot(delta), s = (x*x+y*y)/2
    xx += x*x
    yy += y*y
    xy += x*y
    xs += x*s
    ys += y*s
  }
  const det = xx*yy - xy*xy
  if (!(det > 1e-12 * (xx+yy)**2)) throw Error(invalid)
  return mean.addScaledVector(u,(xs*yy-ys*xy)/det).addScaledVector(v,(ys*xx-xs*xy)/det)
}

/** Fit one closed planar loop and reject partial, sparse or visibly non-circular rims. */
export function circleAt(lines: Line3[], hit: Vector3, normal: Vector3, cut?: Plane): Shape {
  const loop = loopAt(lines,hit)
  const unique = new Map<string,Vector3>()
  for (const line of loop) for (const v of [line.start,line.end]) unique.set(key(v),v)
  const samples = [...unique.values()]
  if (cut && samples.some(p => cut.distanceToPoint(p) < 0)) throw Error('Section splits the rim.')
  const center = fit(samples,normal)
  const radii = samples.map(p => center.distanceTo(p))
  const radius = radii.reduce((a,b) => a+b,0) / samples.length
  const residual = radii.reduce((m,r) => Math.max(m,Math.abs(r-radius)),0)
  if (!(radius > 0) || residual > radius*0.005 || loop.some(l => l.distance() > radius * 1.42))
    throw Error('Rim is outside the circle fit tolerance.')
  return { pieces:[[center]], direction:normal, outline:loop, circle:{radius,residual} }
}
