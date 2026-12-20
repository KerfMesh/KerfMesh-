import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Mesh, LoadingManager } from 'three'
import type { Part, Importer } from './document'
function checked(a: Float32Array) {
  if (!a.length || a.length % 9 || !a.every(Number.isFinite)) throw Error('Invalid triangle data')
  return a
}
const stl: Importer = async (bytes, name, scale) => {
  const g = new STLLoader().parse(bytes).scale(scale, scale, scale)
  return [
    {
      id: '1',
      name,
      positions: checked(new Float32Array(g.attributes.position.array)),
      shade: 0x999999,
      lift: 0,
    },
  ]
}
const glb: Importer = async (bytes) => {
  const h = new DataView(bytes)
  if (h.getUint32(0, true) !== 0x46546c67 || h.getUint32(4, true) !== 2) throw Error('Expected GLB 2.0')
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, h.getUint32(12, true))))
  if (
    json.images?.length ||
    json.skins?.length ||
    json.animations?.length ||
    json.extensionsRequired?.length ||
    json.buffers?.some((b: { uri?: string }) => b.uri)
  )
    throw Error('Use a static uncompressed GLB without textures or links')
  const manager = new LoadingManager().setURLModifier(() => {
    throw Error('External resource blocked')
  })
  const { scene } = await new GLTFLoader(manager).parseAsync(bytes, '')
  scene.updateMatrixWorld(true)
  const parts: Part[] = []
  let count = 0
  scene.traverse((m) => {
    if (!(m instanceof Mesh)) return
    const source = m.geometry
    count += source.index?.count ?? source.attributes.position.count
    if (count > 3000000 || parts.length >= 500) throw Error('Assembly too large')
    const g = (source.index ? source.toNonIndexed() : source.clone()).applyMatrix4(m.matrixWorld)
    const attr = g.attributes.position,
      a = new Float32Array(attr.count * 3)
    for (let i = 0; i < attr.count; i++) a.set([attr.getX(i), attr.getY(i), attr.getZ(i)], i * 3)
    const id = String(parts.length + 1)
    parts.push({ id, name: m.name || 'Part ' + id, positions: checked(a), shade: 0x999999, lift: 0 })
  })
  if (!parts.length) throw Error('No meshes')
  return parts
}
export const importers: Record<string, Importer> = { stl, glb }
