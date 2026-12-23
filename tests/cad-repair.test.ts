import test from 'node:test'
import assert from 'node:assert/strict'
import { BRepSession, meshProvenance, type BRepModel, type KernelDistance, type AnalyticSurface } from '../src/sdk/kernel'
import { cadFeatureReading, cadPairReading } from '../src/sdk/cad-reading'
import { cadRepairBlock, cadRepairIssue, proposeCadRepair } from '../src/sdk/cad-repair'
import { proposeDimensions } from '../src/sdk/dimension-revision'
import { saveDimension, saveFeature, dimensionStatus, packDimensions, openDimensions, inspectDimensions } from '../src/sdk/annotations'

const signal=new AbortController().signal
const note={title:'Bearing gap',note:'Verify after replacement'}
const plane:AnalyticSurface={kind:'plane',originM:[0,0,0],direction:[0,0,1]}
const cylinder:AnalyticSurface={kind:'cylinder',originM:[0,0,0],direction:[0,0,1],radiusM:.005}
const gap=(mm:number,t=1e-9):KernelDistance=>({status:'ok',metres:mm/1000,toleranceMetres:t,
  witnesses:[[0,0,0],[mm/1000,0,0]],surfaces:[cylinder,cylinder]})

async function session(id='old',mm=25,name='fixture') {
  const part={id,name:'Roller',shade:0,lift:0,positions:new Float32Array([0,0,0,1,0,0,0,1,0,0,0,0,1,0,0,0,0,mm]),
    faceIds:['side','end'],triangleFaces:new Uint32Array([0,1])}
  const adapter:BRepModel={parts:[part],shapeRevision:1,dispose(){},
    async properties(){return {surfaceAreaM2:.001,faceAreaM2:.0002,solid:null,surface:cylinder}},
    async minimum(){return gap(mm)}}
  const model=new BRepSession({name,formats:['step'],async open(){return adapter}})
  const load=()=>model.open('step',new ArrayBuffer(1))
  await load()
  const a=model.face(id,0)!,b=model.face(id,1)!
  const single=()=>cadFeatureReading(model,a,[.005,0,0],signal)
  const pair=()=>cadPairReading(model,a,b,signal)
  return {model,adapter,load,a,b,single,pair}
}

test('CAD-only changed file makes no automatic matches, repair rechecks the live kernel and round trips',async()=>{
  const old=await session(), current=await session('new',30)
  const d={...saveDimension(old.model.parts,await old.pair(),{...note,nominalMM:25,toleranceMM:.1}),shown:false}
  const file=await packDimensions(old.model.parts,[d],signal)
  const input=await inspectDimensions(current.model.parts,new Blob([JSON.stringify(file)]),signal)
  assert.equal(input.changed,true)
  const [row]=await proposeDimensions(current.model.parts,input.rows,signal,async()=>assert.fail('mesh query'))
  assert.equal(row.after,undefined)
  assert.match(row.reason!,/CAD faces/)
  const reading=await current.pair()
  current.adapter.minimum=async()=>gap(35,2e-9)
  const proposal=await proposeCadRepair(current.model,row.before,reading,signal)
  const after=proposal.after!
  assert.deepEqual(proposal.cadLabels,['Roller (new) · side','Roller (new) · end'])
  assert.deepEqual(row.before,d)
  assert.equal(after.distanceMM,35)
  assert.deepEqual(after.witnesses[1],{part:'new',pointM:[.035,0,0]})
  assert.equal(after.provenance.toleranceMetres,2e-9)
  assert.equal(after.toleranceMM,.1)
  assert.equal(after.shown,false)
  assert.equal(after.note,note.note)
  assert.equal(dimensionStatus(after),'Outside limit')
  const next=await packDimensions(current.model.parts,[after],signal)
  assert.equal(next.version,2)
  assert.doesNotMatch(JSON.stringify(next),/faceId|cadLabels|shapeRevision/)
  assert.deepEqual(await openDimensions(current.model.parts,new Blob([JSON.stringify(next)]),signal),[after])
})

test('native property repair uses the selected quantity, new placement and no artificial distance tolerance',async()=>{
  const old=await session(), current=await session('new')
  const original=await old.single()
  current.adapter.properties=async()=>({surfaceAreaM2:.003,faceAreaM2:.0004,solid:null,
    surface:{...cylinder,originM:[.025,0,0],radiusM:.007}})
  const reading=await cadFeatureReading(current.model,current.a,[.032,0,0],signal)
  for (const kind of ['radius','diameter','area'] as const) {
    const d=saveFeature(old.model.parts,original,kind,kind==='area'?{...note,nominalMM2:200,toleranceMM2:1}:note)
    const {after}=await proposeCadRepair(current.model,d,reading,signal)
    assert.equal(after!.feature,kind)
    assert.equal(after!.areaMM2??after!.distanceMM,{area:400,radius:7,diameter:14}[kind])
    assert.equal(after!.provenance.toleranceMetres,null)
    assert.equal(after!.witnesses[0].part,'new')
    assert.equal(after!.link,undefined)
    if (kind==='area') assert.equal(dimensionStatus(after!),'Outside limit')
  }
  const radius=saveFeature(old.model.parts,original,'radius',note)
  current.adapter.properties=async()=>({surfaceAreaM2:.003,faceAreaM2:.0004,solid:null,surface:plane})
  await assert.rejects(proposeCadRepair(current.model,radius,reading,signal),/radius/)
})

test('directional CAD repair refreshes angle and directions and rejects another angle family',async()=>{
  const current=await session()
  const d=saveDimension(current.model.parts,await current.pair(),{...note,nominalDeg:0,toleranceDeg:1},false,'angle')
  current.adapter.minimum=async()=>({status:'ok',metres:.025,toleranceMetres:1e-8,
    witnesses:[[0,0,0],[.025,0,0]],surfaces:[cylinder,{...cylinder,direction:[1,0,0]}]})
  const reading=await current.pair()
  const {after}=await proposeCadRepair(current.model,d,reading,signal)
  assert.equal(after?.angleDegrees,90)
  assert.equal(after?.angular?.kind,'axes')
  assert.equal(dimensionStatus(after!),'Outside limit')
  current.adapter.minimum=async()=>({status:'ok',metres:.025,toleranceMetres:1e-8,
    witnesses:[[0,0,0],[.025,0,0]],surfaces:[plane,cylinder]})
  await assert.rejects(proposeCadRepair(current.model,d,reading,signal),/angle type/)
})

test('rejects mesh substitutions, duplicate, stale or foreign faces, kernel changes and invalid solver data',async()=>{
  const x=await session(),other=await session(),foreign=await session('a',25,'another kernel')
  const r=await x.pair()
  const d=saveDimension(x.model.parts,r,note)
  assert.match(cadRepairBlock(d)!,/STEP/)
  assert.match(cadRepairBlock(d,foreign.model)!,/kernel/)
  assert.match(cadRepairIssue(d,{...r,provenance:meshProvenance})!,/CAD faces/)
  assert.match(cadRepairIssue(d,{...r,cadFaces:[x.a,x.a]})!,/different/)
  assert.match(cadRepairIssue(d,r,true)!,/Section/)
  assert.match(cadRepairIssue(d,await x.single())!,/two CAD/)
  await assert.rejects(proposeCadRepair(other.model,d,r,signal),/stale/)
  x.adapter.minimum=async()=>gap(25,NaN)
  await assert.rejects(proposeCadRepair(x.model,d,r,signal),/Invalid kernel/)
  x.adapter.minimum=async()=>({status:'unavailable',reason:'No solution'})
  await assert.rejects(proposeCadRepair(x.model,d,r,signal),/No solution/)
  await x.load()
  await assert.rejects(proposeCadRepair(x.model,d,r,signal),/stale/)
})

test('cancelling a kernel repair discards a late reply',async()=>{
  const x=await session()
  const r=await x.pair()
  const d=saveDimension(x.model.parts,r,note)
  let finish!:(k:KernelDistance)=>void
  x.adapter.minimum=()=>new Promise(resolve=>{finish=resolve})
  const job=new AbortController()
  const pending=proposeCadRepair(x.model,d,r,job.signal)
  job.abort()
  finish(gap(40))
  await assert.rejects(pending,{name:'AbortError'})
  assert.equal(d.distanceMM,25)
})
