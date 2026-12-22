import { gzipSync } from 'node:zlib'
import { ExtrudeGeometry, Mesh, Path, Scene, Shape } from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { centeredFrame } from '../src/lib/motion'
import { packProject } from '../src/lib/project'

// Original schematic profiles. Teeth illustrate the ratio, without modelling contact.
function gear(teeth: number, gap: boolean, x: number) {
  const shape = new Shape()
  const tau = 2 * Math.PI
  for (let i = 0; i < teeth; i++) {
    for (const [phase, delta] of [[0, -2.4], [.14, -2.4], [.36, 1.85], [.64, 1.85], [.86, -2.4]]) {
      const a = (i + phase + (gap ? 0 : .5)) * tau / teeth
      const r = teeth + delta
      const point = [r * Math.cos(a), r * Math.sin(a)] as const
      if (!i && !phase) shape.moveTo(...point)
      else shape.lineTo(...point)
    }
  }
  shape.closePath()
  function hole(x: number, y: number, radius: number) {
    const path = new Path()
    path.absarc(x, y, radius, 0, tau, true)
    shape.holes.push(path)
  }
  hole(0, 0, 4.5)
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6
    hole(teeth * .57 * Math.cos(a), teeth * .57 * Math.sin(a), teeth * .17)
  }
  const geometry = new ExtrudeGeometry(shape, { depth: 8, bevelEnabled: false, curveSegments: 10 })
    .translate(x, 0, -4).scale(.001, .001, .001)
  // Match the loader's flat shading and export positions only.
  geometry.deleteAttribute('normal')
  geometry.deleteAttribute('uv')
  const mesh = new Mesh(geometry)
  mesh.name = (x < 0 ? 'Input' : x > 0 ? 'Output' : 'Idler') + '-' + teeth + 'T'
  return mesh
}

/** Build a portable example once. No exporter code is sent to the browser. */
export async function gearExample() {
  const scene = new Scene()
  scene.add(gear(20, false, -60), gear(40, true, 0), gear(24, false, 64))
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'FileReader')
  if (!previous) Object.defineProperty(globalThis, 'FileReader', { configurable: true, value: class {
    result?: ArrayBuffer
    onloadend?: () => void
    async readAsArrayBuffer(blob: Blob) {
      this.result = await blob.arrayBuffer()
      this.onloadend?.()
    }
  } })
  try {
    const bytes = await new GLTFExporter().parseAsync(scene, { binary: true })
    const project = packProject({
      sourceName: 'Gear train.glb', scale: 1, occurrenceIds: ['1','2','3'],
      hidden: [], assignments: [], gravityMps2: [0,0,-9.80665],
      motion: { kind: 'revolute', frame: centeredFrame('1', [-.06,0,0], 'Z'), angleRad: Math.PI / 2,
        links: [
          { from: '1', partId: '2', originM: [0,0,0], input: 20, output: 40, reverse: true },
          { from: '2', partId: '3', originM: [.064,0,0], input: 40, output: 24, reverse: true },
        ] },
    }, new Uint8Array(bytes as ArrayBuffer))
    return gzipSync(new Uint8Array(await project.arrayBuffer()), { level: 9 }).toString('base64')
  } finally {
    if (!previous) Reflect.deleteProperty(globalThis, 'FileReader')
  }
}
