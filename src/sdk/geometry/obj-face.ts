import { ShapeUtils, Vector2, Vector3 } from 'three'

function turn(a: Vector2,b: Vector2,c: Vector2) {
  return (b.x-a.x)*(c.y-a.y) - (b.y-a.y)*(c.x-a.x)
}

function intersects(a: Vector2,b: Vector2,c: Vector2,d: Vector2) {
  if (Math.max(a.x,b.x) < Math.min(c.x,d.x) || Math.max(c.x,d.x) < Math.min(a.x,b.x) ||
      Math.max(a.y,b.y) < Math.min(c.y,d.y) || Math.max(c.y,d.y) < Math.min(a.y,b.y)) return false
  return turn(a,b,c)*turn(a,b,d) <= 0 && turn(c,d,a)*turn(c,d,b) <= 0
}

/** Project to the dominant plane. Keep the source winding after triangulation. */
export function triangulateFace(vertices: Vector3[]): number[][] {
  const origin = vertices[0]
  const normal = new Vector3()
  const cross = new Vector3()
  const points = vertices.map(v => v.clone().sub(origin))
  for (let i=2;i<points.length;i++) normal.add(cross.crossVectors(points[i-1],points[i]))
  if (!normal.lengthSq()) throw Error('Degenerate face')
  if (points.length === 3) return [[0,1,2]]
  normal.normalize()
  const size = Math.max(...points.map(p => p.length()))
  if (points.some(p => Math.abs(p.dot(normal)) > size * 1e-5))
    throw Error('Non-planar polygon. Triangulate it before export.')
  const x = Math.abs(normal.x), y = Math.abs(normal.y), z = Math.abs(normal.z)
  const flat = points.map(p => x >= y && x >= z ? new Vector2(p.y,p.z)
    : y >= z ? new Vector2(p.z,p.x) : new Vector2(p.x,p.y))
  const n = flat.length
  for (let i=0;i<n;i++) {
    const a = flat[i], b = flat[(i+1)%n]
    if (a.equals(b)) throw Error('Repeated polygon vertex')
    for (let j=i+2;j<n;j++) {
      if (i === 0 && j === n-1) continue
      if (intersects(a,b,flat[j],flat[(j+1)%n])) throw Error('Self-intersecting polygon')
    }
  }
  const area = ShapeUtils.area(flat)
  const triangles = ShapeUtils.triangulateShape(flat,[])
  if (!area || triangles.length !== n-2) throw Error('Cannot triangulate polygon')
  for (const tri of triangles) {
    const [a,b,c] = tri
    const direction = turn(flat[a],flat[b],flat[c])
    if (!direction) throw Error('Degenerate triangle')
    if (direction * area < 0) tri.reverse()
  }
  return triangles
}
