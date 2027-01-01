import { progressStream } from './import-progress'
import { baseAppearance, gltf, readScene, repeatedPrimitives } from './gltf'
import { obj as readObj } from './obj'
import type { MeshExtension } from '../lib/interchange'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Mesh, LoadingManager } from 'three'
import type { Part, Group, Importer } from './document'
function checked(a: Float32Array) {
  if (!a.length || a.length % 9 || !a.every(Number.isFinite)) throw Error('Invalid triangle data')
  return a
}
const stl: Importer = async (bytes, name, scale) => {
  if (bytes.byteLength < 84) throw Error('Incomplete STL file')
  const faces = new DataView(bytes).getUint32(80, true)
  if (84 + faces * 50 !== bytes.byteLength && !new TextDecoder().decode(bytes.slice(0, 9)).includes('solid'))
    throw Error('Invalid STL length or triangle count')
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
function header(bytes:ArrayBuffer,scale:number) {
  if (scale !== 1) throw Error('GLB uses metres')
  if (bytes.byteLength > 25*1024*1024) throw Error('GLB exceeds 25 MiB')
  const h = new DataView(bytes)
  if (bytes.byteLength < 20 || h.getUint32(0, true) !== 0x46546c67 || h.getUint32(4, true) !== 2) throw Error('Expected GLB 2.0')
  const size = h.getUint32(12, true)
  if (h.getUint32(8, true) !== bytes.byteLength || h.getUint32(16, true) !== 0x4e4f534a ||
      size > bytes.byteLength - 20) throw Error('Incomplete or invalid GLB file')
  const json = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(bytes,20,size)))
  return {json,h,size}
}
const glb: Importer = async (bytes,_name,scale,_files,progress) => {
  const {json,h,size}=header(bytes,scale)
  if (
    json.skins?.length ||
    json.extensionsRequired?.length ||
    json.buffers?.some((b: { uri?: string }) => b.uri!==undefined)
  )
    throw Error('Use an uncompressed GLB without skins, required extensions or links')
  if (json.images?.length || json.animations!==undefined) {
    const start = 20+size
    const length = json.buffers?.[0]?.byteLength
    if (json.buffers?.length !== 1 || !Number.isSafeInteger(length) || length <= 0 ||
        start+8 > bytes.byteLength || h.getUint32(start+4,true) !== 0x004e4942 ||
        h.getUint32(start,true) !== bytes.byteLength-start-8 || Math.ceil(length/4)*4 !== bytes.byteLength-start-8 ||
        json.images?.some((image:{uri?:string})=>image.uri !== undefined))
      throw Error('Use a GLB with one embedded binary chunk and embedded image views')
    return readScene(json,[],bytes.slice(start+8,start+8+length),undefined,progress)
  }
  const manager = new LoadingManager().setURLModifier(() => {
    throw Error('External resource blocked')
  })
  const { scene, parser } = await new GLTFLoader(manager).parseAsync(bytes, '')
  scene.updateMatrixWorld(true)
  const parts: Part[] = []
  const stream=progressStream(progress)
  const matches=new Map<object,ReturnType<typeof repeatedPrimitives>>()
  const branches = new Map<number, Group>()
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
    const groups: Group[] = []
    for (let node = m.parent; node && node !== scene; node = node.parent) {
      let group = branches.get(node.id)
      if (!group) {
        const number = branches.size + 1
        group = { id: 'g' + number, name: node.name || 'Group ' + number }
        branches.set(node.id, group)
      }
      groups.push(group)
    }
    const material = m.material
    const index = Array.isArray(material) ? undefined : parser.associations.get(material)?.materials
    const appearance = index === undefined ? undefined : baseAppearance(json.materials[index],index)
    parts.push({ id, appearance, groups: groups.reverse(), name: m.name || 'Part ' + id, positions: checked(a), shade: 0x999999, lift: 0 })
    const part=parts[parts.length-1]
    if (!Array.isArray(material)) {
      let match=matches.get(material)
      if (!match) matches.set(material,match=repeatedPrimitives())
      match(source,part,m.matrixWorld)
    }
    stream.append(part)
  })
  stream.finish()
  if (!parts.length) throw Error('No meshes')
  return parts
}
const obj:Importer=(bytes,name,scale,files)=>readObj(bytes,name,scale,files)
export const importers = Object.freeze({ stl, glb, obj, gltf } satisfies Record<MeshExtension, Importer>)
