import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, MeshStandardMaterial, NoColorSpace, SRGBColorSpace, MirroredRepeatWrapping } from 'three'
import { readScene } from '../src/sdk/gltf'
import { importers } from '../src/sdk/importers'
import { materialSet, showAppearance } from '../src/sdk/display-material'
import { dimensions, imageReader, type Pixels, type BaseMap } from '../src/sdk/texture'
import { rasterize } from '../src/sdk/software'
import { conveyorFiles } from '../src/sdk/conveyor'
import { packProject, unpackProject } from '../src/lib/project'

const pixels:Pixels = {width:2,height:2,data:Uint8Array.from([
  255,0,0,255, 0,255,0,255,
  0,0,255,255, 255,255,255,255,
])}
const map:BaseMap = {image:pixels,wrapS:33648,wrapT:33071}
function header(width=2,height=2) {
  const view = new DataView(new ArrayBuffer(24))
  for (const [i,n] of [0x89504e47,0x0d0a1a0a,13,0x49484452,width,height].entries()) view.setUint32(i*4,n)
  return view
}
function model() {
  return {
    asset:{version:'2.0'}, scenes:[{nodes:[0,1]}],
    nodes:[{mesh:0},{mesh:0,scale:[-1,1,1]}],
    meshes:[{primitives:[{material:0,attributes:{POSITION:0,TEXCOORD_1:1},indices:2}]}],
    accessors:[
      {bufferView:0,componentType:5126,type:'VEC3',count:3},
      {bufferView:1,componentType:5121,type:'VEC2',normalized:true,count:3},
      {bufferView:2,componentType:5121,type:'SCALAR',count:3},
    ],
    buffers:[{uri:'shape.bin',byteLength:51}],
    bufferViews:[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:12,byteStride:4},
      {buffer:0,byteOffset:48,byteLength:3}],
    images:[{uri:'surface.png'}], textures:[{source:0,sampler:0}],samplers:[{wrapS:33648,wrapT:33071}],
    materials:[{name:'Coating',pbrMetallicRoughness:{baseColorFactor:[.5,0,1,1],baseColorTexture:{index:0,texCoord:1}}}],
  }
}
const bytes = new Uint8Array(51)
new Float32Array(bytes.buffer,0,9).set([0,0,0,1,0,0,0,1,0])
bytes.set([0,0,0,0,255,0,0,0,0,255,0,0,2,0,1],36)
const files = [{name:'shape.bin',bytes:bytes.buffer},{name:'surface.png',bytes:header().buffer as ArrayBuffer}]
const decode = async()=>pixels

test('indexed normalized UVs follow reflected winding, with one shared sRGB base map',async()=>{
  let calls = 0
  const [a,b] = await readScene(model(),files,undefined,async()=>{calls++;return pixels})
  assert.equal(calls,1)
  assert.equal(a.appearance?.color,0xbc00ff)
  assert.equal(a.appearance?.name,'Coating')
  assert.equal(a.appearance,b.appearance)
  assert.deepEqual(a.appearance?.map,map)
  assert.deepEqual(a.uv,new Float32Array([0,1,0,0,1,0]))
  assert.deepEqual(b.uv,new Float32Array([1,0,0,0,0,1]))
})

test('invalid colors, coordinates, texture references and wrap modes fail before decode',async()=>{
  for (const edit of [
    (m:ReturnType<typeof model>)=>m.materials[0].pbrMetallicRoughness.baseColorFactor[2]=2,
    (m:ReturnType<typeof model>)=>m.accessors[1].count=2,
    (m:ReturnType<typeof model>)=>m.materials[0].pbrMetallicRoughness.baseColorTexture.texCoord=0,
    (m:ReturnType<typeof model>)=>m.textures[0].source=3,
    (m:ReturnType<typeof model>)=>m.samplers[0].wrapT=7,
  ]) {
    const m = model()
    edit(m)
    await assert.rejects(readScene(m,files,undefined,async()=>assert.fail('unexpected decode')),/Invalid|UV count/)
  }
})

test('read image dimensions and reject oversized or truncated images before allocating pixels', async()=>{
  const jpeg = Uint8Array.from([255,216,255,224,0,4,1,2,255,194,0,8,8,0,2,0,3,1])
  assert.deepEqual(dimensions(new DataView(jpeg.buffer)),{type:'image/jpeg',width:3,height:2})
  const read = imageReader(async()=>assert.fail('unexpected decode'))
  for (const view of [header(4097,1),header(4096,4096),header(0,2),new DataView(jpeg.buffer,0,12)])
    await assert.rejects(read(view),/limit|dimensions/)
})

test('WebGL maps are shared, switch with selection and are released even when disabled', async()=>{
  const [a,b] = await readScene(model(),files,undefined,decode)
  const palette = materialSet()
  const x = palette.create(a), y = palette.create(b)
  const texture = x.map!
  assert.equal(texture,y.map)
  assert.equal(texture.colorSpace,SRGBColorSpace)
  assert.equal(texture.flipY,false)
  assert.equal(texture.wrapS,MirroredRepeatWrapping)
  let disposed = 0
  texture.addEventListener('dispose',()=>disposed++)
  showAppearance(x,a,true,true,false)
  assert.equal(x.map,null)
  assert.equal(x.color.getHex(),0x282828)
  showAppearance(x,a,true,false,false)
  assert.equal(x.map,texture)
  assert.equal(x.color.getHex(),0xbc00ff)
  showAppearance(x,a,false,false,true)
  assert.equal(x.color.getHex(),a.shade)
  assert.equal(x.map,null)
  x.dispose(); y.dispose(); palette.dispose(); palette.dispose()
  assert.equal(disposed,1)
})

test('CPU texture sampling uses top-left coordinates, barycentric UVs, clamp and mirrored repeat',()=>{
  function render(uv:Float32Array) {
    const image = {width:4,height:4,data:new Uint8ClampedArray(64)} as ImageData
    rasterize(image,new Float32Array(16).fill(Infinity),new Vector3(),new Vector3(4,0,0),new Vector3(0,4,0),
      255,0,0,0,170,95,0,map,uv)
    return (index:number)=>[...image.data.slice(index*4,index*4+4)]
  }
  const color = render(new Float32Array([0,0,1,0,0,1]))
  assert.deepEqual(color(0),[255,0,0,255])
  assert.deepEqual(color(3),[0,170,0,255])
  assert.deepEqual(color(12),[0,0,95,255])
  const wrapped = render(new Float32Array([1.25,2,0,0,0,0]))
  assert.deepEqual(wrapped(0),[255,170,95,255])
})

test('textured conveyor restores original JSON, UVs and material assignments from one project',async()=>{
  const {file,files} = conveyorFiles(true)
  const companions = await Promise.all(files.map(async f=>({name:f.name,bytes:await f.arrayBuffer()})))
  const json = new Uint8Array(await file.arrayBuffer())
  const load = async(view:DataView)=>{
    const {width,height} = dimensions(view)
    assert.deepEqual([width,height],[1,64])
    return {width,height,data:new Uint8Array(width*height*4)}
  }
  const parts = await readScene(JSON.parse(await file.text()),companions,undefined,load)
  assert.equal(parts[0].appearance?.name,'Ocean blue')
  assert.equal(parts[10].appearance?.name,'Banded steel')
  assert.equal(parts[10].uv!.length,parts[10].positions.length/3*2)
  assert.equal(parts[10].appearance?.map,parts[18].appearance?.map)
  const saved = packProject({sourceName:file.name,scale:1,occurrenceIds:parts.map(p=>p.id),hidden:['8'],
    assignments:[],gravityMps2:[0,-9.8,0]},json,companions)
  const project = unpackProject(await saved.arrayBuffer())
  const again = await readScene(JSON.parse(new TextDecoder().decode(project.source)),project.companions,undefined,load)
  assert.deepEqual(again,parts)
  assert.deepEqual(project.state.hidden,['8'])
})

test('untextured glTF base factors use linear RGB and no image APIs',async()=>{
  const m = model()
  const json = {...m,images:[],textures:[],materials:[{pbrMetallicRoughness:{baseColorFactor:[0,1,.5,1]}}]}
  const [p] = await importers.gltf(new TextEncoder().encode(JSON.stringify(json)).buffer,'rail.gltf',1,[files[0]])
  assert.deepEqual(p.appearance,{name:'Material 1',color:0x00ffbc,
    surface:{alphaMode:'OPAQUE',alpha:1,cutoff:.5,metallic:1,roughness:1}})
  assert.equal(p.uv,undefined)
})

test('GLB accepts embedded PNG views and refuses image URLs before decoding', async()=>{
  const scene = model()
  const binary = new Uint8Array(76)
  binary.set(bytes)
  binary.set(new Uint8Array(header().buffer),52)
  function glb(external:boolean) {
    const json = new TextEncoder().encode(JSON.stringify({...scene,buffers:[{byteLength:76}],
      bufferViews:[...scene.bufferViews,{buffer:0,byteOffset:52,byteLength:24}],
      images:[external ? {uri:'https://invalid.test/image.png'} : {bufferView:3,mimeType:'image/png'}]}))
    const n = Math.ceil(json.length/4)*4
    const buffer = new ArrayBuffer(28+n+binary.length)
    new Uint32Array(buffer,0,5).set([0x46546c67,2,buffer.byteLength,n,0x4e4f534a])
    new Uint8Array(buffer,20,n).fill(32).set(json)
    new Uint32Array(buffer,20+n,2).set([binary.length,0x004e4942])
    new Uint8Array(buffer,28+n).set(binary)
    return importers.glb(buffer,'textured.glb',1)
  }
  await assert.rejects(glb(true),/embedded image views/)
  // Node has no browser decoder. The valid view reaches that boundary.
  await assert.rejects(glb(false),/Texture decoding requires/)
})

test('two tints sharing one image and sampler also share a GPU map',async()=>{
  const m = model()
  const material = structuredClone(m.materials[0])
  material.pbrMetallicRoughness.baseColorFactor = [1,1,1,1]
  m.materials.push(material)
  m.meshes[0].primitives.push({...m.meshes[0].primitives[0],material:1})
  const [a,b] = await readScene(m,files,undefined,decode)
  assert.notEqual(a.appearance?.color,b.appearance?.color)
  assert.equal(a.appearance?.map,b.appearance?.map)
})

test('packed metal and roughness maps share decoded pixels but use a linear GPU channel',async()=>{
  const m = model()
  Object.assign(m.materials[0],{alphaMode:'MASK',alphaCutoff:.6})
  Object.assign(m.materials[0].pbrMetallicRoughness,{metallicRoughnessTexture:{index:0,texCoord:1}})
  let calls = 0
  const [a,b] = await readScene(m,files,undefined,async()=>{calls++;return pixels})
  assert.equal(calls,1)
  assert.equal(a.uv,a.surfaceUV)
  assert.equal(b.uv,b.surfaceUV)
  const palette = materialSet(), mat = palette.create(a)
  assert.ok(mat instanceof MeshStandardMaterial)
  const packed = mat.metalnessMap!
  assert.equal(packed,mat.roughnessMap)
  assert.notEqual(packed,mat.map)
  assert.equal(packed.channel,1)
  assert.equal(packed.colorSpace,NoColorSpace)
  assert.equal(mat.alphaTest,.6)
  showAppearance(mat,a,false,false,false)
  assert.equal(mat.metalnessMap,null)
  assert.equal(mat.alphaTest,0)
  let count = 0
  packed.addEventListener('dispose',()=>count++)
  mat.dispose()
  palette.dispose()
  assert.equal(count,1)
})

test('packed maps can use an independent UV set on mirrored meshes',async()=>{
  const m = model()
  m.accessors.push({...m.accessors[1],bufferView:3})
  m.bufferViews.push({buffer:0,byteOffset:38,byteLength:10,byteStride:4})
  Object.assign(m.meshes[0].primitives[0].attributes,{TEXCOORD_0:3})
  Object.assign(m.materials[0].pbrMetallicRoughness,{metallicRoughnessTexture:{index:0}})
  const [a,b] = await readScene(m,files,undefined,decode)
  for (const part of [a,b]) {
    assert.notDeepEqual(part.uv,part.surfaceUV)
    assert.deepEqual(part.surfaceUV,new Float32Array(6))
  }
})

test('invalid alpha and scalar values stop import before decoding',async()=>{
  for (const bad of [{alphaMode:'OTHER'},{alphaCutoff:-1},{metallicFactor:2},{roughnessFactor:NaN}]){
    const m = model()
    Object.assign(m.materials[0],bad)
    Object.assign(m.materials[0].pbrMetallicRoughness,bad)
    await assert.rejects(readScene(m,files,undefined,async()=>assert.fail('unexpected decode')),/Invalid glTF/)
  }
})
