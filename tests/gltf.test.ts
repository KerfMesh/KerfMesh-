import assert from 'node:assert/strict'
import test from 'node:test'
import { importers } from '../src/sdk/importers'
import { conveyorFiles } from '../src/sdk/conveyor'
import { MissingCompanions, meshFormats, packProject, unpackProject, type Companion } from '../src/sdk/engineering'
import { restoreProject } from '../src/lib/project'
import { DocumentSession } from '../src/sdk/session'

const encode = (model:unknown)=>new TextEncoder().encode(JSON.stringify(model))
const data = [
  {name:'order.bin',bytes:new Uint16Array([0,1,2]).buffer},
  {name:'rail 1.bin',bytes:new Float32Array([7,0,0,0,7,.1,0,0,7,0,.05,0]).buffer},
]
function fixture() {
  return {
    asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],
    nodes:[{name:'Pair',translation:[1,0,0],children:[1,2]},
      {name:'Left',mesh:0},{name:'Right',mesh:0,translation:[0,0,.25],scale:[-1,1,1]}],
    meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],
    buffers:[{uri:'./parts/rail%201.bin',byteLength:48},{uri:'order.bin',byteLength:6}],
    bufferViews:[{buffer:0,byteLength:48,byteStride:16},{buffer:1,byteLength:6}],
    accessors:[{bufferView:0,byteOffset:4,componentType:5126,type:'VEC3',count:3,min:[0,0,0],max:[.1,.05,0]},
      {bufferView:1,componentType:5123,type:'SCALAR',count:3}],
  }
}
const read = (model:unknown,files:readonly Companion[]=data)=>importers.gltf(encode(model).buffer,'pair.GLTF',1,files)
const state = {sourceName:'pair.GLTF',scale:1,occurrenceIds:['1','2'],hidden:['2'],
  assignments:[],gravityMps2:[0,-9.8,0] as const}

test('two out-of-order files, nested instances, negative scale and interleaved positions',async()=>{
  assert.equal(meshFormats.resolve('pair.GLTF')?.units,'metres')
  const [a,b] = await read(fixture())
  assert.deepEqual([a.name,b.name],['Left','Right'])
  assert.equal(a.groups?.[0].name,'Pair')
  assert.deepEqual(a.positions,new Float32Array([1,0,0,1.1,0,0,1,.05,0]))
  assert.deepEqual(b.positions,new Float32Array([1,.05,.25,.9,0,.25,1,0,.25]))
  assert.notEqual(a.positions.buffer,b.positions.buffer)
})

test('embedded buffers and multiple primitives require no external files', async()=>{
  const model = fixture()
  model.meshes[0].primitives.push(model.meshes[0].primitives[0])
  model.buffers.forEach((b,i)=>b.uri='data:application/octet-stream;base64,'+Buffer.from(data[1-i].bytes).toString('base64'))
  const parts = await read(model,[])
  assert.equal(parts.length,4)
  assert.deepEqual(parts[3].groups?.map(g=>g.name),['Pair','Right'])
  assert.equal(parts[0].name,'Left · 1')
})

test('missing names are actionable and failed replacement preserves hidden parts', async()=>{
  const session = new DocumentSession({name:'Keep',parts:await read(fixture()),sample:false,initialHidden:new Set(['1'])})
  const before = session.current
  for (const files of [[],[data[1]]]) {
    await assert.rejects(session.replace(async()=>({name:'new',sample:false,parts:await read(fixture(),files)}),
      ()=>assert.fail('unexpected render')),e=>{
        assert.ok(e instanceof MissingCompanions)
        assert.deepEqual(e.names,files.length?['order.bin']:['rail 1.bin','order.bin'])
        return true
      })
    assert.equal(session.current,before)
    assert.ok(session.current.hidden.has('1'))
  }
  session.dispose()
})

test('remote, absolute, parent, ambiguous and unused references fail locally',async()=>{
  for (const uri of ['https://x/a','//share/part','../file','%2E%2E/file','C:%5Cfoo','file:///a','a?b','a#b','bad%','blob:a','/path']) {
    const m = fixture()
    m.buffers[0].uri = uri
    await assert.rejects(read(m),/local|URI/)
  }
  const m = fixture()
  m.buffers[1].uri = 'other/rail%201.bin'
  await assert.rejects(read(m),/Ambiguous/)
  await assert.rejects(read(fixture(),[...data,data[0]]),/Duplicate/)
  await assert.rejects(read(fixture(),[...data,{...data[0],name:'private.bin'}]),/Unreferenced/)
})

test('malformed ranges, transforms, cycles, unsupported features and expansion budgets',async()=>{
  for (const edit of [
    {animations:[{}]}, {extensionsRequired:['KHR_draco_mesh_compression']},
    {nodes:[{children:[0]}]}, {nodes:[{mesh:0,translation:[1]}]},
    {nodes:[{mesh:0,rotation:[0,0,0,2]}]}, {bufferViews:[{buffer:0,byteLength:500}]},
    {accessors:[{...fixture().accessors[0],count:4}]},
    {meshes:[{primitives:[{mode:1,attributes:{POSITION:0}}]}]},
    {meshes:[{primitives:Array(501).fill(fixture().meshes[0].primitives[0])}]}
  ]) await assert.rejects(read({...fixture(),...edit}))
  await assert.rejects(read(fixture(),[{name:'order.bin',bytes:new Uint16Array([0,1,3]).buffer},data[1]]),/index/)
  await assert.rejects(read(fixture(),[{name:'order.bin',bytes:new ArrayBuffer(4)},data[1]]),/length/)
  await assert.rejects(read(fixture(),[{name:'order.bin',bytes:new ArrayBuffer(25*1024*1024)},data[1]]),/25 MiB/)
  await assert.rejects(importers.gltf(encode(fixture()).buffer,'test.gltf',.001,data),/metres/)
})

test('project preserves original JSON, local buffers, image and visibility without arbitrary ZIP paths',async()=>{
  const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aL8AAAAASUVORK5CYII=','base64'))
  const model = {...fixture(),images:[{uri:'images/label.png'}]}
  const files = [...data,{name:'label.png',bytes:png.buffer}]
  const parts = await read(model,files)
  await assert.rejects(read(model,data),/label.png/)
  await assert.rejects(read(model,[...data,{name:'label.png',bytes:data[0].bytes}]),/PNG or JPEG/)
  const bytes = await packProject(state,encode(model),files).arrayBuffer()
  const project = unpackProject(bytes)
  assert.deepEqual(project.source,encode(model))
  assert.deepEqual(project.companions,files)
  const restored = await importers.gltf(project.source.slice().buffer,state.sourceName,1,project.companions)
  assert.deepEqual(restored,parts)
  assert.deepEqual([...restoreProject(project.state,restored)],['2'])
  assert.deepEqual(await packProject(project.state,project.source,project.companions).arrayBuffer(),bytes)
  assert.throws(()=>packProject(state,encode(model),[{name:'../bad',bytes:png.buffer}]))
  assert.throws(()=>packProject({...state,sourceName:'foo.glb'},encode(model),files))
  const offset = Buffer.from(bytes).indexOf(png)
  assert.ok(offset>0)
  new Uint8Array(bytes)[offset] ^= 1
  assert.throws(()=>unpackProject(bytes),/Damaged/)
})

test('conveyor loads 19 selectable parts from two buffers with a 480 mm rail',async()=>{
  const {file,files} = conveyorFiles()
  const companions = await Promise.all(files.map(async f=>({name:f.name,bytes:await f.arrayBuffer()})))
  const parts = await importers.gltf(await file.arrayBuffer(),file.name,1,companions)
  assert.equal(parts.length,19)
  assert.equal(parts.reduce((n,p)=>n+p.positions.length/9,0),1272)
  const xs = parts[0].positions.filter((_,i)=>i%3===0)
  assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-.48)<1e-6)
  assert.equal(parts[18].name,'Roller 9')
})
