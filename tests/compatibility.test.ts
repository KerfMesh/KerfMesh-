import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { formatFor, importFormats, meshFormats, planImport, searchFormats, stepSchema } from '../src/sdk/engineering'

const file=(name:string,contents='model')=>new File([contents],name)
async function blocked(files:File[],reason:RegExp,hosted=true) {
  const plan=await planImport(files,hosted)
  assert.equal(plan.action,'blocked')
  assert.match(plan.reason,reason)
}

test('guide is immutable, extensions unique and local support matches registered mesh readers',()=>{
  assert.ok(Object.isFrozen(importFormats))
  const seen=new Set()
  for(const entry of importFormats) {
    assert.ok(Object.isFrozen(entry) && Object.isFrozen(entry.extensions))
    for(const ext of entry.extensions) {
      assert.equal(seen.has(ext),false)
      seen.add(ext)
      assert.equal(formatFor('assembly.'+ext.toUpperCase()),entry)
      assert.equal(!!meshFormats.resolve('part.'+ext),entry.route==='local')
    }
  }
  for (const mesh of meshFormats.formats) assert.equal(formatFor('.'+mesh.extension)?.route,'local')
})

test('CAD guidance distinguishes native assemblies, ambiguous revision suffixes, drawings and unknown types',async()=>{
  assert.equal(searchFormats(' fixture.SLDASM ')[0].label,'SOLIDWORKS')
  assert.equal(searchFormats('solidworks')[0].route,'convert')
  assert.equal(searchFormats('.igs')[0].label,'IGES')
  assert.equal(searchFormats('.step')[0].route,'preview')
  assert.equal(searchFormats('unknown.abcxyz').length,0)
  assert.match(formatFor('housing.PRT.123')!.guidance,/cannot identify/)
  for(const name of ['pump.SLDPRT','fixture.sldasm','gear.CATProduct','joint.asm.6','design.iam'])
    await blocked([file(name)],/licensed translator/)
  await blocked([file('pump.sldasm'),file('pin.sldprt')],/linked parts/)
  await blocked([file('sheet.slddrw')],/drawing reader/)
  await blocked([file('gear.step.txt')],/Unrecognized/)
  await blocked([file('gear.json')],/reports contain no model/)
  await blocked([file('mesh.mtl')],/Companion files alone/)
})

test('STEP requires the hosted route and reports only a bounded declared schema',async()=>{
  const sample=file('sample.STP',readFileSync('public/step/spacing.step','utf8'))
  await blocked([sample],/hosted Viewer/,false)
  const plan=await planImport([sample],true)
  assert.equal(plan.action,'step')
  assert.equal(plan.schema,'AUTOMOTIVE_DESIGN')
  assert.equal(await stepSchema(file('x.step',"random FILE_SCHEMA(('NOT_STEP'));")),undefined)
  assert.equal(await stepSchema(file('x.step',"ISO-10303-21;HEADER;ENDSEC;DATA;FILE_SCHEMA(('BODY'));")),undefined)
  assert.equal(await stepSchema(file('x.step',"ISO-10303-21;"+' '.repeat(8192)+"FILE_SCHEMA(('LATE'));")),undefined)
})

test('single-model routing preserves units, companion order and project header recovery',async()=>{
  const image=file('a.png'), mtl=file('test.mtl'), obj=file('part.obj')
  const choice=await planImport([image,obj,mtl],false)
  assert.equal(choice.action,'units')
  assert.equal(choice.file,obj)
  assert.deepEqual(choice.companions,[image,mtl])
  assert.equal((await planImport([file('rotor.stl')],true)).action,'units')
  assert.equal((await planImport([file('a.bin'),file('model.gltf')],false)).action,'mesh')
  await blocked([file('assembly.gltf'),file('other.stp')],/Multiple models/)
  await blocked([obj,file('gear.gltf')],/one model at a time/)
  const header=new Uint8Array(42)
  header.set([80,75,3,4])
  header[26]=12
  header.set(new TextEncoder().encode('project.json'),30)
  for(const name of ['saved.km.zip','saved.bin','model.step','part.glb'])
    assert.equal((await planImport([new File([header],name)],true)).action,'project')
})

test('invalid GLB header, version and size are distinct from a valid routing hint',async()=>{
  const binary=(version:number,length:number)=>new File([new Uint32Array([0x46546c67,version,length])],'a.glb')
  await blocked([file('a.glb')],/Invalid GLB header/)
  await blocked([binary(1,12)],/version 1/)
  await blocked([binary(2,40)],/length mismatch/)
  assert.equal((await planImport([binary(2,12)],true)).action,'mesh')
})

test('size and selection limits reject unusable sources and keep OBJ geometry-only recovery',async()=>{
  const large=file('large.bin')
  Object.defineProperty(large,'size',{value:25*1024*1024})
  await blocked([file('a.gltf'),large],/Combined file limit/)
  assert.equal((await planImport([file('a.obj'),large],false)).action,'units')
  await blocked([file('a.gltf'),...Array.from({length:65},(_,i)=>file(i+'.bin'))],/64 companion/)
  await blocked([file('empty.stp','')],/empty/)
  await assert.rejects(planImport([],true),/Choose a model/)
})

test('the guide describes motion and keeps Blender conversion local and explicit',async()=>{
  assert.match(formatFor('moving.glb')!.guidance,/node animation/)
  assert.match(formatFor('shape.gltf')!.guidance,/position morphs/)
  assert.equal(formatFor('design.blend')!.route,'convert')
  await blocked([file('design.blend')],/to_glb\.py/)
})
