import { Matrix4, Quaternion, Vector3 } from 'three'
import { checkSelection, resources, type Companion } from '../lib/interchange/companions'
import type { Group, Importer, Part } from './document'

interface View { buffer:number; byteOffset?:number; byteLength:number; byteStride?:number }
interface Accessor { bufferView:number; byteOffset?:number; type:string; componentType:number; count:number; sparse?:unknown; normalized?:boolean }
interface Primitive { attributes:{POSITION:number}; indices?:number; mode?:number; targets?:unknown[] }
interface NodeDef {
  name?:string; children?:number[]; mesh?:number
  translation?:number[]; rotation?:number[]; scale?:number[]; matrix?:number[]
  extensions?:{ EXT_mesh_gpu_instancing?:unknown }
}
interface Model {
  asset:{version:string}; scene?:number; scenes:{nodes:number[]}[]; nodes:NodeDef[]
  meshes:{name?:string;primitives:Primitive[]}[]
  buffers:{uri:string;byteLength:number}[]; bufferViews:View[]; accessors:Accessor[]
  images?:{uri?:string;bufferView?:number;mimeType?:string}[]
  animations?:unknown[]; skins?:unknown[]; extensionsRequired?:unknown[]
}
function nat(n:number) { return Number.isSafeInteger(n) && n >= 0 }
function at<T>(items:T[], index:number) {
  if (!nat(index) || index >= items.length || !items[index]) throw Error('Invalid glTF reference')
  return items[index]
}
function tuple(value:number[], n:number) {
  if (!Array.isArray(value) || value.length !== n || !value.every(Number.isFinite)) throw Error('Invalid node transform')
  return value
}
function local(node:NodeDef) {
  const matrix = new Matrix4()
  if (node.matrix !== undefined) {
    const a = tuple(node.matrix,16)
    if (node.translation || node.rotation || node.scale || a[3] || a[7] || a[11] || a[15] !== 1)
      throw Error('Expected an affine matrix without separate transforms')
    return matrix.fromArray(a)
  }
  const q = new Quaternion().fromArray(tuple(node.rotation ?? [0,0,0,1],4))
  if (Math.abs(q.lengthSq()-1) > 1e-4) throw Error('Invalid rotation quaternion')
  return matrix.compose(new Vector3().fromArray(tuple(node.translation ?? [0,0,0],3)),
    q.normalize(), new Vector3().fromArray(tuple(node.scale ?? [1,1,1],3)))
}

function resolveViews(model:Model, files:readonly Companion[]) {
  const refs = resources(files)
  const buffers = model.buffers.map(b => {
    const bytes = refs.get(b.uri)
    if (!nat(b.byteLength) || !b.byteLength || (bytes && bytes.byteLength !== b.byteLength))
      throw Error('glTF buffer length mismatch · ' + b.uri.slice(0,80))
    return bytes
  })
  const images = (model.images ?? []).map(image => {
    if ((image.uri === undefined) === (image.bufferView === undefined)) throw Error('Invalid glTF image reference')
    return image.uri === undefined ? undefined : refs.get(image.uri,true)
  })
  refs.finish()
  const views = model.bufferViews.map(v => {
    const bytes = at(buffers,v.buffer)!
    const offset = v.byteOffset ?? 0
    if (!nat(offset) || !nat(v.byteLength) || !v.byteLength || offset + v.byteLength > bytes.byteLength)
      throw Error('glTF buffer view outside file')
    if (v.byteStride !== undefined && (!nat(v.byteStride) || v.byteStride<4 || v.byteStride>252 || v.byteStride%4))
      throw Error('Invalid glTF byte stride')
    return new DataView(bytes,offset,v.byteLength)
  })
  // Keep image bytes for portable saves. Never invoke a decoder or a URL loader.
  images.forEach((bytes,i) => {
    const image = model.images![i]
    const view = bytes ? new DataView(bytes) : at(views,image.bufferView!)
    const png = view.byteLength >= 8 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a
    const jpeg = view.byteLength >= 3 && view.getUint16(0) === 0xffd8 && view.getUint8(2) === 0xff
    if (!(png || jpeg) || (image.mimeType && image.mimeType !== (png ? 'image/png' : 'image/jpeg')))
      throw Error('Expected a PNG or JPEG companion · image ' + (i+1))
  })
  return views
}

function accessor(model:Model, views:DataView[], index:number, positions:boolean) {
  const a = at(model.accessors,index)
  const view = at(views,a.bufferView)
  const size = a.componentType === 5121 ? 1 : a.componentType === 5123 ? 2 : a.componentType === 5125 ? 4 : 0
  if (a.normalized || a.sparse || (positions ? a.type !== 'VEC3' || a.componentType !== 5126 : a.type !== 'SCALAR' || !size))
    throw Error('Use dense float positions and unsigned triangle indices')
  const step = positions ? 12 : size
  const stride = model.bufferViews[a.bufferView].byteStride ?? step
  const start = a.byteOffset ?? 0
  const alignment = positions ? 4 : step
  if (!nat(start) || start%alignment || view.byteOffset%alignment || !nat(a.count) || !a.count ||
      stride < step || (!positions && stride !== step) || start + (a.count-1)*stride + step > view.byteLength)
    throw Error('Invalid glTF accessor range or alignment')
  return {view,start,stride,count:a.count}
}

function triangles(model:Model, views:DataView[], primitive:Primitive, world:Matrix4, budget:number) {
  if ((primitive.mode ?? 4) !== 4 || primitive.targets?.length) throw Error('Export static triangle primitives without morph targets')
  const p = accessor(model,views,primitive.attributes.POSITION,true)
  const ix = primitive.indices === undefined ? undefined : accessor(model,views,primitive.indices,false)
  const n = ix?.count ?? p.count
  if (n%3 || n > budget) throw Error('Invalid triangle count or more than one million triangles')
  const result = new Float32Array(n*3)
  const v = new Vector3()
  const mirror = world.determinant() < 0
  for (let i=0;i<n;i++) {
    let index = i
    if (ix) {
      const b = ix.start + i*ix.stride
      index = ix.stride === 1 ? ix.view.getUint8(b) : ix.stride === 2 ? ix.view.getUint16(b,true) : ix.view.getUint32(b,true)
      if (index >= p.count) throw Error('glTF index outside position data')
    }
    const b = p.start + index*p.stride
    v.set(p.view.getFloat32(b,true),p.view.getFloat32(b+4,true),p.view.getFloat32(b+8,true)).applyMatrix4(world)
    const corner = mirror ? i + 2 - 2*(i%3) : i
    v.toArray(result,3*corner)
  }
  if (!result.every(Number.isFinite)) throw Error('Non-finite glTF geometry')
  return result
}

function label(value:unknown, fallback:string) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0,256) : fallback
}

/** Decode only geometry from the default scene. No loader sees a user-controlled URL. */
export const gltf:Importer = async (bytes,name,scale,files=[]) => {
  if (scale !== 1) throw Error('glTF uses metres')
  checkSelection(name,files.map(f=>f.name))
  if (files.reduce((n,f)=>n+f.bytes.byteLength,bytes.byteLength)>25*1024*1024) throw Error('glTF set exceeds 25 MiB')
  let model: Model
  try { model = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)) }
  catch { throw Error('Expected UTF-8 glTF JSON') }
  if (model?.asset?.version !== '2.0' || model.animations?.length || model.skins?.length || model.extensionsRequired?.length)
    throw Error('Use static glTF 2.0 without skins, animation or required extensions')
  for (const list of [model.scenes,model.nodes,model.meshes,model.buffers,model.bufferViews,model.accessors])
    if (!Array.isArray(list) || !list.length || list.length > 65536) throw Error('Missing or oversized glTF table')
  if (model.buffers.length > 256 || !Array.isArray(model.images ?? []) || (model.images?.length ?? 0) > 256)
    throw Error('Invalid or excessive glTF resources')
  const views = resolveViews(model,files)
  const seen = new Set<number>()
  const parts:Part[] = []
  let remaining = 3_000_000
  function visit(index:number, parent:Matrix4, groups:Group[]) {
    const node = at(model.nodes,index)
    if (groups.length >= 64 || seen.has(index) || seen.size >= 10000) throw Error('Repeated, cyclic or oversized glTF node tree')
    if (node.extensions?.EXT_mesh_gpu_instancing) throw Error('Expand GPU instances before export')
    seen.add(index)
    const world = local(node).premultiply(parent)
    if (!world.elements.every(Number.isFinite)) throw Error('Invalid glTF world transform')
    const group = { id:'g'+index,name:label(node.name,'Group '+(index+1)) }
    if (node.mesh !== undefined) {
      const mesh = at(model.meshes,node.mesh)
      if (!Array.isArray(mesh.primitives) || !mesh.primitives.length || mesh.primitives.length+parts.length>500)
        throw Error('Empty glTF mesh or more than 500 parts')
      const multi = mesh.primitives.length > 1
      mesh.primitives.forEach((primitive,i) => {
        const positions = triangles(model,views,primitive,world,remaining)
        remaining -= positions.length/3
        const id = String(parts.length+1)
        const title = label(node.name,label(mesh.name,'Part '+id))
        parts.push({id, name:multi ? title+' · '+(i+1) : title, groups:multi ? [...groups,group] : groups,
          positions,shade:0x999999,lift:0})
      })
    }
    if (!Array.isArray(node.children ?? [])) throw Error('Invalid glTF children')
    for (const child of node.children ?? []) visit(child,world,[...groups,group])
  }
  const roots = at(model.scenes,model.scene ?? 0).nodes
  if (!Array.isArray(roots)) throw Error('Missing glTF scene nodes')
  for (const root of roots) visit(root,new Matrix4(),[])
  if (!parts.length) throw Error('No meshes in glTF scene')
  return parts
}
