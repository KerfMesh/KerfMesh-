import { progressStream, type MeshReadOptions } from './import-progress'
import { imageReader, wrapping, type Appearance, type BaseMap, type Decode } from './texture'
import { Color, Matrix4, Quaternion, Vector3 } from 'three'
import { checkSelection, resources, type Companion } from '../lib/interchange/companions'
import type { Group, Importer, Part } from './document'

interface View { buffer:number; byteOffset?:number; byteLength:number; byteStride?:number }
interface Accessor { bufferView:number; byteOffset?:number; type:string; componentType:number; count:number; sparse?:unknown; normalized?:boolean }
interface MapInfo {index:number;texCoord?:number;extensions?:{KHR_texture_transform?:unknown}}
interface Material {
  alphaMode?:'OPAQUE'|'MASK'|'BLEND'
  alphaCutoff?:number
  name?:string
  pbrMetallicRoughness?:{
    baseColorFactor?: number[]
    baseColorTexture?: MapInfo
    metallicRoughnessTexture?: MapInfo
    metallicFactor?:number
    roughnessFactor?:number
  }
}
interface Primitive { attributes:{POSITION:number;[key:string]:number}; material?:number; indices?:number; mode?:number; targets?:unknown[] }
interface NodeDef {
  name?:string; children?:number[]; mesh?:number
  translation?:number[]; rotation?:number[]; scale?:number[]; matrix?:number[]
  extensions?:{ EXT_mesh_gpu_instancing?:unknown }
}
interface Model {
  materials?: Material[]
  textures?: {source:number; sampler?:number}[]
  samplers?: {wrapS?:number; wrapT?:number}[]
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

function resolveViews(model:Model, files:readonly Companion[], binary?:ArrayBuffer) {
  const refs = resources(files)
  const buffers = model.buffers.map(b => {
    const bytes = binary ?? refs.get(b.uri)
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
  const imageViews = images.map((bytes,i) => {
    const image = model.images![i]
    const view = bytes ? new DataView(bytes) : at(views,image.bufferView!)
    const png = view.byteLength >= 8 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a
    const jpeg = view.byteLength >= 3 && view.getUint16(0) === 0xffd8 && view.getUint8(2) === 0xff
    if (!(png || jpeg) || (image.mimeType && image.mimeType !== (png ? 'image/png' : 'image/jpeg')))
      throw Error('Expected a PNG or JPEG companion · image ' + (i+1))
    return view
  })
  return { views, imageViews }
}

function accessor(model:Model, views:DataView[], index:number, kind:'position'|'index'|'uv') {
  const a = at(model.accessors,index)
  const view = at(views,a.bufferView)
  const size = a.componentType === 5121 ? 1 : a.componentType === 5123 ? 2 : a.componentType === 5125 ? 4 : 0
  const float = a.componentType === 5126 && !a.normalized
  const valid = kind === 'position' ? a.type === 'VEC3' && float :
    kind === 'index' ? a.type === 'SCALAR' && size && !a.normalized :
    a.type === 'VEC2' && (float || ((size === 1 || size === 2) && a.normalized === true))
  if (!valid || a.sparse) throw Error('Unsupported glTF ' + kind + ' accessor')
  const component = float ? 4 : size
  const step = kind === 'position' ? 12 : kind === 'index' ? size : 2*component
  const stride = model.bufferViews[a.bufferView].byteStride ?? step
  const start = a.byteOffset ?? 0
  const alignment = component
  if (!nat(start) || start%alignment || view.byteOffset%alignment || !nat(a.count) || !a.count ||
      stride < step || (kind === 'index' && stride !== step) || start + (a.count-1)*stride + step > view.byteLength)
    throw Error('Invalid glTF accessor range or alignment')
  return {view,start,stride,count:a.count,component}
}

function coordinate(view:DataView, offset:number, size:number) {
  return size === 4 ? view.getFloat32(offset,true) : size === 2 ? view.getUint16(offset,true)/65535 : view.getUint8(offset)/255
}

interface Binding { appearance?:Appearance; channel?:number; surfaceChannel?:number }

function triangles(model:Model, views:DataView[], primitive:Primitive, world:Matrix4, budget:number,
    {channel,surfaceChannel}:Binding) {
  if ((primitive.mode ?? 4) !== 4 || primitive.targets?.length) throw Error('Export static triangle primitives without morph targets')
  const p = accessor(model,views,primitive.attributes.POSITION,'position')
  const ix = primitive.indices === undefined ? undefined : accessor(model,views,primitive.indices,'index')
  const n = ix?.count ?? p.count
  if (n%3 || n > budget) throw Error('Invalid triangle count or more than one million triangles')
  const channels = new Map<number,{tex:ReturnType<typeof accessor>;uv:Float32Array}>()
  function coordinates(id?:number) {
    if (id === undefined) return
    const existing = channels.get(id)
    if (existing) return existing.uv
    const tex = accessor(model,views,primitive.attributes['TEXCOORD_'+id],'uv')
    if (tex.count !== p.count) throw Error('UV count must match position count')
    const uv = new Float32Array(n*2)
    channels.set(id,{tex,uv})
    return uv
  }
  const uv = coordinates(channel), surfaceUV = coordinates(surfaceChannel)
  const streams = [...channels.values()]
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
    for (let j=0;j<streams.length;j++) {
      const {tex,uv} = streams[j]
      const t = tex.start + index*tex.stride
      uv[2*corner] = coordinate(tex.view,t,tex.component)
      uv[2*corner+1] = coordinate(tex.view,t+tex.component,tex.component)
    }
  }
  // Validate after Float32 storage, where a finite transform can overflow.
  for (let i=0;i<result.length;i++) if (!Number.isFinite(result[i])) throw Error('Non-finite glTF geometry')
  if (streams.some(s=>!s.uv.every(Number.isFinite))) throw Error('Non-finite glTF texture coordinates')
  return {positions:result,uv,surfaceUV}
}

function label(value:unknown, fallback:string) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0,256) : fallback
}

export function baseAppearance(material:Material,index:number):Appearance {
  const pbr = material.pbrMetallicRoughness
  const factor = pbr?.baseColorFactor ?? [1,1,1,1]
  const unit = (n:number) => Number.isFinite(n) && n>=0 && n<=1
  if (!Array.isArray(factor) || factor.length !== 4 || !factor.every(unit)) throw Error('Invalid glTF base color')
  const {alphaMode='OPAQUE',alphaCutoff:cutoff=.5} = material
  const {metallicFactor:metallic=1,roughnessFactor:roughness=1} = pbr ?? {}
  if (!['OPAQUE','MASK','BLEND'].includes(alphaMode) || !Number.isFinite(cutoff) || cutoff<0)
    throw Error('Invalid glTF alpha mode or cutoff')
  if (!unit(metallic) || !unit(roughness)) throw Error('Invalid glTF metallic or roughness factor')
  return {name:label(material.name,'Material '+(index+1)),color:new Color().fromArray(factor).getHex(),
    surface:{alphaMode,alpha:factor[3],cutoff,metallic,roughness}}
}

function appearances(model:Model, images:DataView[], decode?:Decode) {
  const read = imageReader(decode)
  const maps = new Map<string,BaseMap>()
  let texturePixels = 8_388_608
  const materials = new Map<number,Binding>()
  const pending: (()=>Promise<void>)[] = []
  function bind(info:MapInfo|undefined, target:{map?:BaseMap}, role:string) {
    if (!info) return
    const channel = info.texCoord ?? 0
    if (!nat(channel) || info.extensions?.KHR_texture_transform)
      throw Error('Export textures with baked UV coordinates')
    const texture = at(model.textures ?? [],info.index)
    const sampler = texture.sampler === undefined ? {} : at(model.samplers ?? [],texture.sampler)
    const source = at(images,texture.source)
    const wrapS = wrapping(sampler.wrapS), wrapT = wrapping(sampler.wrapT)
    // Packed scalar maps and sRGB colors require distinct GPU color spaces.
    const key = [role,texture.source,wrapS,wrapT].join('/')
    pending.push(async()=>{
      let map = maps.get(key)
      if (!map) {
        const image = await read(source)
        texturePixels -= image.width*image.height
        if (texturePixels < 0) throw Error('Too many texture sampler variants')
        map = {image,wrapS,wrapT}
        maps.set(key,map)
      }
      target.map = map
    })
    return channel
  }
  function resolve(index?:number):Binding {
    if (index === undefined) return {}
    const previous = materials.get(index)
    if (previous) return previous
    const material = at(model.materials ?? [],index)
    const pbr = material.pbrMetallicRoughness
    const appearance = baseAppearance(material,index)
    const channel = bind(pbr?.baseColorTexture,appearance,'color')
    const surfaceChannel = bind(pbr?.metallicRoughnessTexture,appearance.surface!,'scalar')
    const result = {appearance,channel,surfaceChannel}
    materials.set(index,result)
    return result
  }
  return {resolve, async finish() { for (const load of pending) await load() }}
}

// Match only occurrences of the same primitive with the same linear transform.
// Validate the Float32 translation against *every* original vertex in the worker.
// Large coordinates and cancellation must not silently move inspection targets.
export function repeatedPrimitives() {
  type Reference={part:Part;matrix:Matrix4;tolerance?:number}
  const first=new Map<object,Map<string,Reference>>()
  return (primitive:object,part:Part,world:Matrix4)=>{
    if (part.appearance?.surface?.alphaMode==='BLEND') return
    let transforms=first.get(primitive)
    if (!transforms) first.set(primitive,transforms=new Map())
    const linear=world.elements.slice(0,12).join(',')
    const prior=transforms.get(linear)
    if (!prior) {
      transforms.set(linear,{part,matrix:world})
      return
    }
    const a=prior.matrix.elements,b=world.elements
    const base=prior.part.positions
    const offset:[number,number,number]=[Math.fround(b[12]-a[12]),Math.fround(b[13]-a[13]),Math.fround(b[14]-a[14])]
    if (!offset.every(Number.isFinite)) return
    if (prior.tolerance===undefined) {
      let extent=0
      for (let i=3;i<base.length;i++) extent=Math.max(extent,Math.abs(base[i]-base[i%3]))
      prior.tolerance=Math.min(1e-6,extent*1e-5)
    }
    for (let i=0;i<base.length;i++) {
      const projected=Math.fround(base[i]+offset[i%3])
      if (Math.abs(projected-part.positions[i])>prior.tolerance) return
    }
    prior.part.repeat ??= {base,offset:[0,0,0]}
    part.repeat={base,offset}
    // Identical primitive, material binding and triangle winding.
    part.uv=prior.part.uv
    part.surfaceUV=prior.part.surfaceUV
  }
}

/** No loader sees a user-controlled URL. */
export const gltf:Importer = async (bytes,name,scale,files=[],progress) => {
  if (scale !== 1) throw Error('glTF uses metres')
  checkSelection(name,files.map(f=>f.name))
  if (files.reduce((n,f)=>n+f.bytes.byteLength,bytes.byteLength)>25*1024*1024) throw Error('glTF set exceeds 25 MiB')
  let model: Model
  try { model = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)) }
  catch { throw Error('Expected UTF-8 glTF JSON') }
  return readScene(model,files,undefined,undefined,progress)
}

export async function readScene(model:Model,files:readonly Companion[],binary?:ArrayBuffer,decode?:Decode,progress?:MeshReadOptions['progress']) {
  if (model?.asset?.version !== '2.0' || model.animations?.length || model.skins?.length || model.extensionsRequired?.length)
    throw Error('Use static glTF 2.0 without skins, animation or required extensions')
  for (const list of [model.scenes,model.nodes,model.meshes,model.buffers,model.bufferViews,model.accessors])
    if (!Array.isArray(list) || !list.length || list.length > 65536) throw Error('Missing or oversized glTF table')
  if (model.buffers.length > 256 || !Array.isArray(model.images ?? []) || (model.images?.length ?? 0) > 256)
    throw Error('Invalid or excessive glTF resources')
  const {views,imageViews} = resolveViews(model,files,binary)
  const colors = appearances(model,imageViews,decode)
  const seen = new Set<number>()
  const parts:Part[] = []
  const stream=progressStream(progress)
  const match=repeatedPrimitives()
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
        const binding = colors.resolve(primitive.material)
        const {positions,uv,surfaceUV} = triangles(model,views,primitive,world,remaining,binding)
        remaining -= positions.length/3
        const id = String(parts.length+1)
        const title = label(node.name,label(mesh.name,'Part '+id))
        parts.push({id, name:multi ? title+' · '+(i+1) : title, groups:multi ? [...groups,group] : groups,
          positions,uv,surfaceUV,appearance:binding.appearance,shade:0x999999,lift:0})
        match(primitive,parts[parts.length-1],world)
        stream.append(parts[parts.length-1])
      })
    }
    if (!Array.isArray(node.children ?? [])) throw Error('Invalid glTF children')
    for (const child of node.children ?? []) visit(child,world,[...groups,group])
  }
  const roots = at(model.scenes,model.scene ?? 0).nodes
  if (!Array.isArray(roots)) throw Error('Missing glTF scene nodes')
  for (const root of roots) visit(root,new Matrix4(),[])
  if (!parts.length) throw Error('No meshes in glTF scene')
  stream.finish()
  await colors.finish()
  return parts
}
