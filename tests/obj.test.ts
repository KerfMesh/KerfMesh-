import assert from 'node:assert/strict'
import test from 'node:test'
import { importers } from '../src/sdk/importers'
import { createMeshRegistry,meshFormats,packProject,unpackProject } from '../src/sdk/engineering'
import { restoreProject } from '../src/lib/project'
import { viseFile } from '../src/viewer/vise'
import { DocumentSession } from '../src/sdk/session'

const bytes = (text:string) => new TextEncoder().encode(text)
const read = (text:string,scale = .001) => importers.obj(bytes(text).buffer,'Plate.OBJ',scale)
const vertices = 'v 0 0 0\nv 100 0 0\nv 100 60 0\nv 0 60 0\n'
const face = 'f 1 2 3 4'
const extent = (values:Float32Array) => {
  const x = values.filter((_,i) => i%3 === 0)
  return Math.max(...x)-Math.min(...x)
}
test('mesh discovery matches worker providers and isolates host registrations', () => {
  assert.deepEqual(meshFormats.formats.map(f=>f.extension).sort(),Object.keys(importers).sort())
  assert.equal(meshFormats.resolve('plate.OBJ')?.units,'choose')
  assert.equal(meshFormats.resolve('plate.GlB')?.units,'metres')
  for (const name of ['plate.obj.zip','OBJ','file.__proto__','file.toString']) assert.equal(meshFormats.resolve(name),undefined)
  const format = {extension:'custom',label:'Demo',units:'choose' as const}
  const registry = createMeshRegistry([format])
  format.label = 'Changed'
  assert.equal(registry.resolve('one.custom')?.label,'Demo')
  assert.equal(meshFormats.resolve('one.custom'),undefined)
  assert.throws(()=>createMeshRegistry([format,format]),/Duplicate/)
  assert.throws(()=>createMeshRegistry([{...format,extension:'.custom'}]),/Invalid/)
})

test('100 mm polygon keeps winding, separate names, indexed normals and relative references',async()=>{
  const data = ['# geometry only','mtllib remote.mtl','o Fixture','g Plate',vertices,'vn 0 0 1',
    'vt .5 .5','usemtl Brass','f 1/1/1 2/1/1 3/1/1 4/1/1 # first','g Plate','f -1//-1 -2//-1 -3//-1 -4//-1'].join('\n')
  const parts = await read(data.replaceAll('\n','\r\n'))
  assert.deepEqual(parts.map(p=>[p.id,p.name,p.groups?.[0].name]),[['1','Plate','Fixture'],['2','Plate','Fixture']])
  assert.notEqual(parts[0].positions.buffer,parts[1].positions.buffer)
  for (const [i,p] of parts.entries()) {
    assert.ok(Math.abs(extent(p.positions)-.1)<1e-6)
    assert.equal(p.positions.length,18)
    assert.ok(Math.abs(area(p.positions)-(i ? -.006 : .006))<1e-8)
  }
  for (const scale of [.001,.01,.0254,1]) {
    const [p] = await read(vertices+face,scale)
    assert.ok(Math.abs(extent(p.positions)-100*scale)<1e-6)
  }
})

function area(p:Float32Array) {
  let sum = 0
  for (let i=0;i<p.length;i+=9) {
    const [x,y,,u,v,,a,b] = p.subarray(i,i+9)
    sum += ((u-x)*(b-y)-(a-x)*(v-y))/2
  }
  return sum
}

test('concave contour excludes the notch and preserves reversed winding',async()=>{
  const shape = 'v 0 0 0\nv 4 0 0\nv 4 4 0\nv 2 1 0\nv 0 4 0\n'
  const [p] = await read(shape+'f 5 4 3 2 1',1)
  assert.equal(p.positions.length,27)
  assert.equal(area(p.positions),-10)
})

test('invalid topology, syntax, encoding and over-budget inputs fail with diagnostics',async()=>{
  for (const invalid of ['f 0 2 3','f 1 2 5','f -5 2 3','f 1 2 2','f 1 2 3 2','f 1 3 2 4',
    'f 1/1 2 3','f 1//1 2 3','f 1/ 2 3','f 1 2','v NaN 3 2','v 1e50 2 3','l 1 2','curv 1 2','p 1',
    'f '+('1 '.repeat(129)), 'x'.repeat(16385)])
    await assert.rejects(read(vertices+invalid),/OBJ line 5/)
  await assert.rejects(read(vertices+'v 0 60 20\nf 1 2 3 5'),/Non-planar/)
  await assert.rejects(read(vertices+face+'\0'),/null bytes/)
  await assert.rejects(read(vertices),/No polygon/)
  await assert.rejects(read(vertices+face,NaN),/scale/)
  await assert.rejects(read(vertices+'g A\nf 1 2 3\n'.repeat(501)),/500 parts/)
  await assert.rejects(importers.obj(new Uint8Array([255]).buffer,'bad.obj',1),/UTF-8/)
  await assert.rejects(importers.obj(new ArrayBuffer(25*1024*1024+1),'large.obj',1),/25 MiB/)
})

test('the bench vise survives a project round trip with hidden parts, units and source bytes',async()=>{
  const file = viseFile()
  const source = new Uint8Array(await file.arrayBuffer())
  const parts = await importers.obj(source.buffer,file.name,.001)
  assert.equal(parts.length,14)
  assert.equal(parts.reduce((sum,p)=>sum+p.positions.length/9,0),968)
  assert.equal(parts[0].name,'Base plate')
  assert.ok(Math.abs(extent(parts[0].positions)-.1)<1e-6)
  const state = {sourceName:file.name,scale:.001,occurrenceIds:parts.map(p=>p.id),hidden:['3','7'],
    assignments:[],gravityMps2:[0,-9.81,0] as const}
  const project = unpackProject(await packProject(state,source).arrayBuffer())
  assert.equal(project.cad,false)
  assert.deepEqual(project.source,source)
  const again = await importers.obj(new Uint8Array(project.source).buffer,project.state.sourceName,project.state.scale)
  assert.deepEqual(again,parts)
  assert.deepEqual([...restoreProject(project.state,again)],['3','7'])
  assert.throws(()=>packProject({...state,scale:.1},source),/scale/)
})

test('a failed OBJ replacement retains the open model and visibility revision',async()=>{
  const parts = await read(vertices+face)
  const session = new DocumentSession({parts,name:'original.obj',sample:false})
  session.edit(session.current,{type:'visibility',hidden:new Set(['1'])})
  const before = session.current
  await assert.rejects(session.replace(async()=>({name:'bad.obj',parts:await read(vertices+'f 1 2 8'),sample:false}),
    ()=>assert.fail('invalid geometry reached renderer')),/OBJ line 5/)
  assert.equal(session.current,before)
  session.dispose()
})
