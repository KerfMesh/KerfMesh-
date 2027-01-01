import assert from 'node:assert/strict'
import test from 'node:test'
import { packProject, unpackProject } from '../src/sdk/engineering'
import { importers } from '../src/sdk/importers'

const encode=(model:unknown)=>new TextEncoder().encode(JSON.stringify(model))
function fixture() {
  const streams=[
    new Float32Array([0,0,0, 1,0,0, 0,1,0]),
    new Uint32Array([0,2,1]),
    new Float32Array([1,0,0, 0,1,0, 0,0,1]),
    new Float32Array([0,2]),
    new Float32Array([0,1]),
    new Float32Array([5,1,0, 6,0,0]),
    new Float32Array([0,0,0,1, 0,0,1,0]),
    new Float32Array([0,0,0, 1,1,1, 0,0,0, 0,0,0, 2,2,2, 0,0,0]),
  ]
  const names=['VEC3','SCALAR','VEC3','SCALAR','SCALAR','VEC3','VEC4','VEC3']
  const accessors=streams.map((s,i)=>({bufferView:i,componentType:i===1?5125:5126,type:names[i],
    count:s.length/(names[i]==='SCALAR'?1:Number(names[i][3]))}))
  let byteLength=0
  const bufferViews=streams.map(s=>{
    const byteOffset=byteLength
    byteLength+=s.byteLength
    return {buffer:0,byteOffset,byteLength:s.byteLength}
  })
  const model={
    asset:{version:'2.0'},scenes:[{nodes:[2]}],
    nodes:[{mesh:0,weights:[.5]},{mesh:0},{children:[0,1],scale:[-2,3,1],translation:[5,1,0]}],
    meshes:[{weights:[.25],primitives:[{attributes:{POSITION:0},indices:1,targets:[{POSITION:2}]}]}],
    buffers:[{byteLength}],bufferViews,accessors,
    animations:[{
      name:'  Feed  ',samplers:[{input:3,output:4},{input:3,output:5},{input:3,output:6,interpolation:'STEP'}],
      channels:[{sampler:0,target:{node:0,path:'weights'}},{sampler:1,target:{node:2,path:'translation'}},
        {sampler:2,target:{node:0,path:'rotation'}}],
    },{
      name:'',samplers:[{input:3,output:7,interpolation:'CUBICSPLINE'}],
      channels:[{sampler:0,target:{node:1,path:'scale'}}],
    }],
  }
  const bytes=()=>Uint8Array.from(Buffer.concat(streams.map(s=>Buffer.from(s.buffer)))).buffer
  const json=()=>encode({...model,buffers:[{byteLength,uri:'pen.bin'}]})
  const files=()=>[{name:'pen.bin',bytes:bytes()}]
  return {streams,model,bytes,json,files,read:()=>importers.gltf(json().buffer,'pen.gltf',1,files())}
}

function binary(model:unknown,bytes:ArrayBuffer) {
  const json=encode(model),size=Math.ceil(json.length/4)*4
  const data=new Uint8Array(28+size+bytes.byteLength)
  new Uint32Array(data.buffer,0,5).set([0x46546c67,2,data.length,size,0x4e4f534a])
  data.fill(32,20,20+size).set(json,20)
  new Uint32Array(data.buffer,20+size,2).set([bytes.byteLength,0x004e4942])
  data.set(new Uint8Array(bytes),28+size)
  return data.buffer
}

test('GLB and companion glTF retain hierarchy, multiple clips and world-space morph data',async()=>{
  const f=fixture()
  const parts=await f.read()
  assert.deepEqual(await importers.glb(binary(f.model,f.bytes()),'pen.glb',1),parts)
  assert.equal(parts.length,2)
  const data=parts[0].animation!
  assert.ok(data)
  assert.deepEqual(structuredClone(data),data)
  assert.equal(parts[1].animation,undefined)
  assert.ok(parts.every(p=>!p.repeat))
  assert.deepEqual(data.nodes.map(n=>[n.index,n.parent,n.weights]),[[2,-1,undefined],[0,2,[.5]],[1,2,[.25]]])
  assert.deepEqual(data.clips.map(c=>[c.name,c.duration]),[['Feed',2],['Clip 2',2]])
  assert.deepEqual(data.clips.flatMap(c=>c.channels.map(ch=>ch.interpolation)),['LINEAR','LINEAR','STEP','CUBICSPLINE'])
  assert.deepEqual(data.clips[1].channels[0].values,f.streams[7])
  assert.deepEqual(data.bindings.map(b=>[b.id,b.node]),[['1',0],['2',1]])
  const first=data.bindings[0]
  assert.deepEqual(first.rest.slice(12),[5,1,0,1])
  assert.deepEqual(first.indices,new Uint32Array([1,2,0]))
  assert.deepEqual(first.deltas?.[0],new Float32Array([-2,0,0, 0,3,0, 0,0,1]))
  assert.deepEqual(parts[0].positions,new Float32Array([3,2.5,0, 5,4,.5, 4,1,0]))
  // The second mesh uses its own defaults even though no clip animates its weights.
  assert.deepEqual(parts[1].positions,new Float32Array([3,1.75,0, 5,4,.25, 4.5,1,0]))
})

test('archive round trip restores source tracks and preserves occurrence IDs',async()=>{
  const f=fixture()
  const state={sourceName:'pen.gltf',scale:1,occurrenceIds:['1','2'],hidden:['2'],
    assignments:[],gravityMps2:[0,-9.8,0] as const}
  const project=unpackProject(await packProject(state,f.json(),f.files()).arrayBuffer())
  const parts=await importers.gltf(project.source.slice().buffer,state.sourceName,1,project.companions)
  assert.deepEqual(parts,await f.read())
  assert.deepEqual(project.state.hidden,['2'])
})

test('unindexed morphs omit identity maps but follow mirrored winding',async()=>{
  const f=fixture()
  Reflect.deleteProperty(f.model.meshes[0].primitives[0],'indices')
  Reflect.deleteProperty(f.model.meshes[0],'weights')
  Reflect.deleteProperty(f.model.nodes[0],'weights')
  f.model.nodes[2].scale=[1,1,1]
  const [part]=await f.read()
  assert.equal(part.animation!.bindings[0].indices,undefined)
  assert.deepEqual(part.animation!.nodes[1].weights,[0])
  assert.deepEqual(part.positions,new Float32Array([5,1,0, 6,1,0, 5,2,0]))
  f.model.nodes[2].scale=[-1,1,1]
  const [mirror]=await f.read()
  assert.deepEqual(mirror.animation!.bindings[0].indices,new Uint32Array([2,1,0]))
  assert.deepEqual(mirror.positions,new Float32Array([5,2,0, 4,1,0, 5,1,0]))
})

test('decoded budgets include every reuse of a target or shared keyframe accessor',async()=>{
  const f=fixture()
  function addStream(values:Float32Array<ArrayBuffer>,type:string,width:number) {
    const {accessors,bufferViews,buffers}=f.model
    const bufferView=bufferViews.length
    bufferViews.push({buffer:0,byteOffset:buffers[0].byteLength,byteLength:values.byteLength})
    buffers[0].byteLength+=values.byteLength
    f.streams.push(values)
    return accessors.push({bufferView,type,componentType:5126,count:values.length/width})-1
  }
  const input=addStream(Float32Array.from({length:25000},(_,i)=>i),'SCALAR',1)
  const output=addStream(new Float32Array(75000),'VEC3',3)
  f.model.animations=Array(16).fill({samplers:[{input,output}],
    channels:[{sampler:0,target:{node:2,path:'translation'}}]})
  const read=()=>importers.glb(binary(f.model,f.bytes()),'pen.glb',1)
  await assert.rejects(read(),/keyframe budget/)
  f.model.animations.length=1
  const POSITION=addStream(new Float32Array(48000),'VEC3',3)
  f.model.nodes[0].weights=f.model.meshes[0].weights=Array(128).fill(0)
  const primitive=f.model.meshes[0].primitives[0]
  primitive.attributes.POSITION=POSITION
  primitive.targets=Array(128).fill({POSITION})
  await assert.rejects(read(),/Morph target budget/)
})

test('malformed tracks, transforms and morph targets fail before import',async()=>{
  async function reject(edit:(f:ReturnType<typeof fixture>)=>void,reason:RegExp) {
    const f=fixture()
    edit(f)
    await assert.rejects(f.read(),reason)
  }
  await reject(f=>f.streams[3][0]=-1,/times/)
  await reject(f=>f.streams[3][1]=0,/times/)
  await reject(f=>f.streams[4][1]=NaN,/keyframe/)
  await reject(f=>f.streams[6][3]=2,/quaternion/)
  await reject(f=>f.streams[2][2]=Infinity,/displacement/)
  await reject(f=>f.model.accessors[2].count=2,/vertex count/)
  await reject(f=>f.model.accessors[4].count=1,/output count/)
  await reject(f=>f.model.accessors[4].componentType=5125,/accessor/)
  await reject(f=>f.model.nodes[2].scale![0]=0,/Non-invertible/)
  await reject(f=>Object.assign(f.model.nodes[0],{matrix:[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]}),/matrix/)
  await reject(f=>f.model.meshes[0].weights.push(1),/weights/)
  await reject(f=>Reflect.deleteProperty(f.model.meshes[0].primitives[0].targets[0],'POSITION'),/POSITION/)
  await reject(f=>f.model.meshes[0].primitives[0].targets=Array(129).fill({POSITION:2}),/128/)
  await reject(f=>f.model.animations[0].channels.push(f.model.animations[0].channels[0]),/Duplicate/)
  await reject(f=>f.model.animations[0].channels[0].target.node=99,/active scene/)
  await reject(f=>f.model.animations[0].channels[0].target.path='pointer',/Unsupported/)
  await reject(f=>f.model.animations[0].channels[0].sampler=4,/reference/)
  await reject(f=>f.model.animations[0].samplers[1].interpolation='bad',/interpolation/)
  await reject(f=>f.model.animations[1].samplers[0].output=5,/output count/)
  await reject(f=>f.model.animations[0].channels=Array(4097).fill({}),/channel budget/)
})

test('animated GLB keeps embedded-only, metre and feature restrictions',async()=>{
  const f=fixture()
  for (const edit of [{skins:[{}]},{extensionsRequired:['KHR_draco_mesh_compression']},
    {images:[{uri:'label.png'}]},{buffers:[{uri:'pen.bin',byteLength:f.bytes().byteLength}]}]) {
    await assert.rejects(importers.glb(binary({...f.model,...edit},f.bytes()),'pen.glb',1),/GLB/)
  }
  await assert.rejects(importers.glb(binary(f.model,f.bytes()),'pen.glb',.001),/metres/)
})
