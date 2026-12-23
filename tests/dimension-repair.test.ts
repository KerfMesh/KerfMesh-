import test from 'node:test'
import assert from 'node:assert/strict'
import type { Part, Reading } from '../src/sdk/contracts'
import { linkedPreview, recheckMesh } from '../src/sdk/geometry/feature-link'
import { linkedPair, recheckPair } from '../src/sdk/geometry/pair-link'
import { dimensionTriangle } from '../src/sdk/geometry/dimension'
import { proposeDimensions, proposeRepair, referenceName } from '../src/sdk/dimension-revision'
import { saveFeature, saveDimension, dimensionStatus, packDimensions, openDimensions, meshProvenance } from '../src/sdk/engineering'

const original:Part={id:'a',name:'Plate',shade:0,lift:0,
  positions:new Float32Array([0,0,0,.125,0,0,.125,.125,0, 0,0,0,.125,.125,0,0,.125,0])}
const remesh:Part={...original,positions:new Float32Array([
  0,0,0,.25,0,0,.125,.0625,0, .25,0,0,.25,.125,0,.125,.0625,0,
  .25,.125,0,0,.125,0,.125,.0625,0, 0,.125,0,0,0,0,.125,.0625,0])}
const signal=new AbortController().signal
const text={title:'Base',note:'Check before machining'}
async function face(part:Part):Promise<Reading> {
  const {link,choices}=await linkedPreview({kind:'face',positions:part.positions,index:0,point:[.0625,.001,0]})
  return {markers:[],single:{link,choices,part:part.id}}
}

test('remeshed face requires a fresh selection, retains metadata and relinks on the next revision',async()=>{
  const before={...saveFeature([original],await face(original),'area',{...text,nominalMM2:15625,toleranceMM2:2}),shown:false}
  const copy=structuredClone(before)
  const [broken]=await proposeDimensions([remesh],[before],signal,recheckMesh)
  assert.ok(broken.reason && !broken.after)
  const row=proposeRepair([remesh],before,await face(remesh))
  assert.equal(row.manual,true)
  assert.deepEqual(before,copy)
  const after=row.after!
  assert.equal(after.areaMM2,31250)
  assert.equal(after.shown,false)
  assert.equal(after.note,text.note)
  assert.notEqual(after.link?.signature,before.link?.signature)
  assert.equal(dimensionStatus(after),'Outside limit')
  const file=await packDimensions([remesh],[after],signal)
  assert.equal(file.version,4)
  const saved=await openDimensions([remesh],new Blob([JSON.stringify(file)]),signal)
  const next={...remesh,positions:remesh.positions.map((x,i)=>i%3?x:x/2)}
  const [repeat]=await proposeDimensions([next],saved,signal,recheckMesh)
  assert.equal(repeat.after?.areaMM2,15625)
  assert.equal(dimensionStatus(repeat.after!),'Within limit')
})

test('repair refuses snapshots, native or sectioned picks, missing links and unfinished or unrelated readings',async()=>{
  const fresh=await face(remesh)
  const before=saveFeature([original],await face(original),'area',text)
  const single=fresh.single!
  assert.throws(()=>proposeRepair([remesh],{...before,link:undefined},fresh),/linked mesh/)
  assert.throws(()=>proposeRepair([remesh],before,fresh,true),/Section/)
  assert.throws(()=>proposeRepair([remesh],before,{...fresh,single:{...single,kernel:'CAD'}}),/mesh picks/)
  assert.throws(()=>proposeRepair([remesh],before,{...fresh,single:{...single,link:undefined}}),/reusable/)
  assert.throws(()=>proposeRepair([remesh],before,{...fresh,calculating:true}),/Calculating/)
  assert.throws(()=>proposeRepair([remesh],before,{markers:[]}),/area/)
  assert.throws(()=>proposeRepair([],before,fresh))
})

async function pair(part:Part,w:number,y:number):Promise<Reading> {
  const {positions,id}=part
  const response=await linkedPair({
    a:{positions,kind:'edge',index:0,point:[.03125,0,0]},
    b:{positions,kind:'edge',index:0,point:[w,y,0]}})
  assert.ok('ends' in response && response.pairLinks)
  const [a,b]=response.analysis.toA!.ends!
  const triangle=dimensionTriangle(response.analysis,'toA')!
  return {markers:[],method:'toA',angle:response.angle,angleReference:response.angleReference,
    triangle:{...triangle,screen:{x:0,y:0}},pairLinks:response.pairLinks,provenance:meshProvenance,
    witnesses:[{part:id,pointM:a},{part:id,pointM:b}],mm:Math.hypot(...a.map((v,i)=>v-b[i]))*1000}
}

test('a replacement pair uses the new occurrence, picks and triangle and survives v5 exchange',async()=>{
  const before=saveDimension([original],await pair(original,.125,.03125),text)
  const other={...original,id:'b',name:'New plate'}
  const replacement=await pair(other,.125,.0625)
  const after=proposeRepair([other],before,replacement).after!
  assert.equal(referenceName(before,0),'Plate (a)')
  assert.equal(referenceName(after,1),'New plate (b)')
  assert.equal(referenceName({...before,pair:[{...before.pair![0],occurrence:'invalid'},before.pair![1]]},0),'a')
  assert.equal(after.distanceMM,62.5)
  assert.equal(after.method,'toA')
  assert.notEqual(after.diagonalMM,before.diagonalMM)
  assert.notEqual(after.pair![1].occurrence,before.pair![1].occurrence)
  assert.notEqual(after.pair![1].fraction,before.pair![1].fraction)
  assert.deepEqual(after.witnesses.map(w=>w.part),['b','b'])
  const file=await packDimensions([other],[after],signal)
  assert.equal(file.version,5)
  const saved=await openDimensions([other],new Blob([JSON.stringify(file)]),signal)
  const [row]=await proposeDimensions([other],saved,signal,recheckMesh,recheckPair)
  assert.equal(row.after?.distanceMM,62.5)
})

test('a repaired angle must keep ordered snap types, method and angular reference',async()=>{
  const reading=await pair(original,.125,.03125)
  const before=saveDimension([original],reading,{...text,nominalDeg:90,toleranceDeg:1},false,'angle')
  const fresh=await pair(original,.125,.0625)
  const attempt=(overrides:Partial<Reading>)=>proposeRepair([original],before,{...fresh,...overrides})
  assert.throws(()=>attempt({method:'minimum'}),/method/)
  assert.throws(()=>attempt({angleReference:undefined}),/angle type/)
  assert.throws(()=>attempt({pairLinks:undefined}),/reusable/)
  const [a,b]=fresh.pairLinks!
  assert.throws(()=>attempt({pairLinks:[a,{...b,snap:'midpoint'}]}),/snap types/)
  assert.equal(attempt({}).after?.angular?.kind,'lines')
  assert.equal(dimensionStatus(attempt({}).after!),'Within limit')
})
