import { Shape, Path, ExtrudeGeometry, BufferGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Part } from './document'
const tau = Math.PI * 2
function ring(outer: number, inner: number, height: number, gear = false) {
  const s = new Shape()
  if (gear) {
    for (let i = 0; i < 32; i++) {
      for (const [phase, r] of [
        [0, 92],
        [0.18, 92],
        [0.36, outer],
        [0.64, outer],
        [0.82, 92],
      ]) {
        const a = ((i + phase) * tau) / 32
        const x = r * Math.cos(a),
          y = r * Math.sin(a)
        if (!i && !phase) s.moveTo(x, y)
        else s.lineTo(x, y)
      }
    }
    s.closePath()
    for (let i = 0; i < 8; i++) {
      const h = new Path(),
        a = (i * tau) / 8
      h.absarc(65 * Math.cos(a), 65 * Math.sin(a), 16, 0, tau, true)
      s.holes.push(h)
    }
  } else s.absarc(0, 0, outer, 0, tau, false)
  const h = new Path()
  h.absarc(0, 0, inner, 0, tau, true)
  s.holes.push(h)
  const b = Math.min(0.85, height / 5)
  return new ExtrudeGeometry(s, {
    depth: height - 2 * b,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: 40,
  })
    .translate(0, 0, b - height / 2)
    .rotateX(-Math.PI / 2)
}
function part(name: string, g: BufferGeometry, y: number, shade: number, lift: number): Part {
  g.translate(0, y, 0).scale(0.001, 0.001, 0.001)
  return {
    id: name,
    name,
    positions: g.attributes.position.array as Float32Array,
    normals: g.attributes.normal.array as Float32Array,
    finish: 'turned',
    shade,
    lift: lift * 0.001,
  }
}
function screws() {
  const list: BufferGeometry[] = []
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * tau) / 8,
      x = 36 * Math.cos(a),
      z = 36 * Math.sin(a)
    list.push(ring(5, 2, 5).translate(x, 0, z), ring(2.01, 0.01, 1).translate(x, -2, z))
  }
  return mergeGeometries(list)
}
/** Reference assembly in SI units, Y up. */
export function sample(): Part[] {
  const branch = (name: string, ...parts: Part[]) =>
    parts.map(p => ({ ...p, groups: [{ id: 'group:' + name, name }] }))
  return [
    ...branch('Transmission',
      part('Spur gear · 32T', ring(100, 29, 22, true), 0, 0x999999, 0),
      part('Retaining plate', ring(44, 28, 6), 14, 0x383838, 31),
    ),
    ...branch('Hub',
      part('Bearing race', ring(27, 20, 32), 6, 0xbcbcbc, 64),
      part('Drive sleeve', ring(19, 12, 67), 5, 0x686868, 111),
    ),
    ...branch('Mounting',
      part('Socket screws × 8', screws(), 19.5, 0xd3d3d3, 81),
      part('Base flange', ring(49, 29, 9), -15.5, 0x535353, -45),
    ),
  ]
}
