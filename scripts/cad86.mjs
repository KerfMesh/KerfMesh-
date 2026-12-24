// Run after tools/cad/validate.py. Use geometry and occurrence frames from XDE.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {captureCad,resolveCad} from '../src/sdk/cad-reference.ts'
import {importers} from '../src/sdk/importers.ts'
import {centeredFrame,clearanceQuery,scanClearance,solidClearance,surfaceQuery} from '../src/sdk/engineering.ts'

const read=file=>readFileSync(join(process.argv[2],file))
const docs=JSON.parse(read('local.json'))
for(const parts of Object.values(docs))for(const p of parts){
 p.positions=Float32Array.from(p.positions)
 p.triangleFaces=Uint32Array.from(p.triangleFaces)
}
function capture(parts){
 const p=parts.find(x=>x.name==='Pin'),index=p.supports.indexOf('cylinder')
 return captureCad(parts,{single:{part:p.id},cadFaces:[{partId:p.id,faceId:p.faceIds[index]}],
  features:[{surface:{kind:p.supports[index]}}]},1)?.[0]
}
function resolve(parts,ref){
 return resolveCad({parts,face:(id,seed)=>{
  const p=parts.find(x=>x.id===id),index=p.triangleFaces[seed]
  return {name:p.name,kind:p.supports[index]}
 }},ref)
}
const original=capture(docs.base)
assert.ok(original.local)
for(const name of ['base','moved','seam','freecad']){
 const {face,anchor}=resolve(docs[name],original)
 assert.deepEqual(face,{name:'Pin',kind:'cylinder'})
 assert.ok(anchor.every(Number.isFinite))
 assert.deepEqual(capture(docs[name]),original)
}
assert.equal(capture(docs.repeated),undefined)
assert.throws(()=>resolve(docs.repeated,original),/Ambiguous/)
assert.throws(()=>resolve(docs.half,original),/path changed/)
const changed={...docs.half[0],name:'Pin',groups:docs.base[0].groups}
assert.throws(()=>resolve([changed],original),/Face count changed/)
const parts=await importers.glb(Uint8Array.from(read('assembly.glb')).buffer,'assembly.glb',1,[])
assert.equal(parts.length,2)
assert.ok(parts[0].name.includes('Pin')&&parts[1].name.includes('Other'))
assert.notDeepEqual(parts[0].appearance,parts[1].appearance)
console.log('GLB and local reference round trips passed')
const {rows,probe}=JSON.parse(read('rotary.json'))
const body=(id,p)=>({id,positions:Float32Array.from(p)})
for(const item of rows){
 const arm=body('arm',item.arm),stop=body('stop',item.stop)
 for(const x of [0,.015]){
  const pin=body('pin',probe.map((c,i)=>i%3===0?c+x:c))
  const result=solidClearance(surfaceQuery([arm,pin],[['arm','pin']]))[0]
  assert.equal(result.relation,x?'second-inside-first':'separate')
 }
 const input=clearanceQuery([arm,stop],{kind:'revolute',frame:centeredFrame('arm',[0,0,0],'Z'),angleRad:0},[['arm','stop']])
 for(const [i,reference] of item.reference.entries()){
  const range={kind:'revolute',startRad:i?Math.PI/2:0,endRad:i?0:Math.PI/2,samples:2}
  const {rotation:r}=scanClearance(input,range).pairs[0]
  assert.equal(r.status,'contact')
  const error=Math.abs(r.angleRad-reference)
  console.log((arm.positions.length+stop.positions.length)/9,'triangles',i?'reverse':'forward',reference,error)
  assert.ok(error<(item.step<.3?.002:.006))
 }
}
