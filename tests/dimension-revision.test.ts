import test from 'node:test'
import assert from 'node:assert/strict'
import { linkedPreview, recheckMesh } from '../src/sdk/geometry/feature-link'
import { proposeDimensions } from '../src/sdk/dimension-revision'
import { saveFeature, packDimensions, inspectDimensions, openDimensions, dimensionStatus } from '../src/sdk/engineering'
import { sample } from '../src/sdk/sample'
import type { Part, XYZ } from '../src/sdk/contracts'
import type { FeatureKind } from '../src/sdk/feature-dimensions'

const plate:Part={id:'a',name:'Plate',lift:0,shade:0,
  positions:new Float32Array([0,0,0,.125,0,0,.125,.125,0, 0,0,0,.125,.125,0,0,.125,0])}
const signal=new AbortController().signal
const blob=(data:unknown)=>new Blob([JSON.stringify(data)])
const wider={...plate,positions:plate.positions.map((v,i)=>i%3?v:v*2+1)}
async function capture(part:Part,kind:FeatureKind,point:XYZ=[.05,.001,0]) {
  const {link,choices}=await linkedPreview({kind:kind==='length'?'edge':kind==='area'?'face':'circle',
    index:0,point,positions:part.positions})
  assert.ok(link)
  const text={title:'Check '+kind,note:'inspection'}
  return saveFeature([part],{markers:[],single:{part:part.id,link,choices}},kind,kind==='length'?
    {...text,nominalMM:125,toleranceMM:1}:text)
}

test('strict restore rejects revisions, review recomputes translated and stretched features and refreshes limits',async()=>{
  const rows=[await capture(plate,'length'),{...await capture(plate,'area'),shown:false}]
  const file=await packDimensions([plate],rows,signal)
  assert.equal(file.version,4)
  assert.deepEqual(await openDimensions([plate],blob(file),signal),rows)
  await assert.rejects(openDimensions([wider],blob(file),signal),/Geometry changed/)
  const input=await inspectDimensions([wider],blob(file),signal)
  assert.equal(input.changed,true)
  const proposed=await proposeDimensions([wider],input.rows,signal,recheckMesh)
  const [edge,face]=proposed.map(r=>r.after!)
  assert.equal(edge.distanceMM,250)
  assert.equal(edge.witnesses[0].pointM[0],1)
  assert.equal(face.areaMM2,31250)
  assert.equal(face.shown,false)
  assert.equal(edge.note,'inspection')
  assert.equal(dimensionStatus(edge),'Outside limit')
  assert.equal(dimensionStatus(rows[0]),'Within limit')
  assert.deepEqual(input.rows,rows)
  const next=await packDimensions([wider],[edge,face],signal)
  assert.deepEqual(await openDimensions([wider],blob(next),signal),[edge,face])
  const back=await proposeDimensions([plate],[edge,face],signal,recheckMesh)
  assert.equal(back[0].after?.distanceMM,125)
})

test('fitted radius and diameter follow the same rim after resizing, distorted rim is rejected',async()=>{
  const gear=sample()[0]
  const rows=await Promise.all((['radius','diameter'] as const).map(k=>capture(gear,k,[.082,-.011,0])))
  const stretched=(all:boolean)=>({...gear,positions:gear.positions.map((v,i)=>all||i%3===0?v*2:v)})
  const proposals=await proposeDimensions([stretched(true)],rows,signal,recheckMesh)
  assert.ok(Math.abs(proposals[0].after!.distanceMM-32)<.001)
  assert.ok(Math.abs(proposals[1].after!.distanceMM-64)<.001)
  const invalid=await proposeDimensions([stretched(false)],rows,signal,recheckMesh)
  assert.ok(invalid.every(r=>r.reason && !r.after))
})

test('missing, renamed, regrouped and rewelded parts never silently attach, snapshots are skipped',async()=>{
  const row=await capture(plate,'area')
  for (const parts of [[],[{...plate,name:'Other'}],[{...plate,groups:[{id:'1',name:'Group'}]}],
    [{...plate,positions:plate.positions.slice(0,9)}],
    [{...plate,positions:plate.positions.map((v,i)=>i===9?.03125:v)}],
    [{...plate,positions:plate.positions.map((v,i)=>i===17?.03125:v)}]]) {
    const [result]=await proposeDimensions(parts,[row],signal,recheckMesh)
    assert.ok(result.reason && !result.after)
  }
  const mixed=await proposeDimensions([wider],[row,{...row,link:undefined}],signal,recheckMesh)
  assert.ok(mixed[0].after)
  assert.match(mixed[1].reason!,/Snapshot/)
})

test('partial sections stay snapshots and malformed references or false legacy envelopes are rejected',async()=>{
  const cut=await linkedPreview({index:0,point:[.1,.01,0],kind:'face',positions:plate.positions},
    {normal:[1,0,0],constant:-.05})
  assert.equal(cut.link,undefined)
  const row=await capture(plate,'length')
  const pack=await packDimensions([plate],[row],signal)
  for (const patch of [{seed:1.2},{edge:[-1,0]},{seed:100000},{signature:'fake'},{occurrence:null},{edge:[0,0]}])
    await assert.rejects(inspectDimensions([wider],blob({...pack,dimensions:[{...row,link:{...row.link,...patch}}]}),signal),/reference/)
  await assert.rejects(inspectDimensions([wider],blob({...pack,version:3}),signal),/reference/)
  const abort=new AbortController()
  await assert.rejects(proposeDimensions([plate],[row],abort.signal,async q=>{
    const result=await recheckMesh(q)
    abort.abort()
    return result
  }),/abort/i)
})
