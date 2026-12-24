import test from 'node:test'
import assert from 'node:assert/strict'
import { conveyorFiles } from '../src/sdk/conveyor'
import { gltf } from '../src/sdk/gltf'
import { meshClearance, surfaceQuery, reviewResult, packReview, openReview,
  type ReviewDraft, type ReviewAnchor } from '../src/sdk/engineering'

async function rollers() {
  const {file,files}=conveyorFiles()
  const parts=await gltf(await file.arrayBuffer(),file.name,1,
    await Promise.all(files.map(async f=>({name:f.name,bytes:await f.arrayBuffer()}))))
  const pair=parts.filter(p=>['Roller 5','Roller 6'].includes(p.name)).map(p=>p.id)
  const draft:ReviewDraft={
    revision:'B.2',comment:'Check the gap ≤ 9 mm?\n<plain text>',pair:[pair[0],pair[1]],
    limits:{axis:'z',nominalMM:200,toleranceMM:.1,minimumMM:9},
    camera:{eyeM:[1,2,-3],targetM:[.01,.04,0],halfSpanM:.15,zoom:1.75},
    hidden:parts.filter(p=>!pair.includes(p.id)).map(p=>p.id),
    cut:{axis:'z',fraction:.4,flipped:true,fill:'cross'},
  }
  const measure=async ({pair,limits}:ReviewAnchor)=>{
    const z=parts.find(p=>p.id===pair[0])!.positions.filter((_,i)=>i%3===2)
    const gap=meshClearance(surfaceQuery(parts,[pair]))[0]
    return reviewResult(limits,pair,(Math.max(...z)-Math.min(...z))*1000,gap)
  }
  const signal=new AbortController().signal
  const saved=await packReview(parts,draft,await measure(draft),signal)
  return {parts,draft,saved,signal,measure}
}
const blob=(data:unknown)=>new Blob([JSON.stringify(data,null,2)])

test('a separate import reopens the camera, cut, visibility, Unicode note and measured pair',async()=>{
  const {saved,draft}=await rollers()
  const {parts,signal,measure}=await rollers()
  assert.ok(blob(saved).size<4096)
  assert.ok(!JSON.stringify(saved).includes('positions'))
  const opened=await openReview(parts,' B.2 ',blob(saved),signal,measure)
  assert.deepEqual(opened.draft,draft)
  assert.equal(opened.result.clearance.comparison,'Outside limit')
  assert.equal(opened.result.clearance.gapMM.toFixed(3),'8.000')
  assert.equal(opened.result.dimension.extentMM.toFixed(3),'200.000')
  assert.equal(opened.result.provenance.source,'mesh')
})

test('a different revision, occurrence path or hidden geometry stops before measuring',async()=>{
  const {parts,saved,signal}=await rollers()
  const fail=async()=>assert.fail('stale review reached geometry worker')
  const open=(revision='B.2')=>openReview(parts,revision,blob(saved),signal,fail)
  await assert.rejects(open('B.3'),/Stale/)
  await assert.rejects(open(' '),/revision/)
  const original=parts[0].groups
  parts[0].groups=[{id:'g',name:'other assembly'}]
  await assert.rejects(open(),/Stale/)
  parts[0].groups=original
  parts[0].positions[0]+=.001
  await assert.rejects(open(),/Stale/)
})

test('invalid and oversized files cannot supply partial views or hidden anchors',async()=>{
  const {parts,saved,signal}=await rollers()
  const open=(file:Blob)=>openReview(parts,'B.2',file,signal,async()=>assert.fail('invalid package reached worker'))
  for (const patch of [
    {version:2},{format:'report'},{pair:['missing','16']},{pair:['15','15']},
    {hidden:['15']},{hidden:['1','1']},{hidden:['missing']},{comment:' '},{comment:'X'.repeat(2001)},
    {cut:{...saved.cut,fraction:2}},{cut:{...saved.cut,fill:'invalid'}},{limits:{...saved.limits,toleranceMM:-1}},
    {camera:{...saved.camera,zoom:0}},{camera:{...saved.camera,eyeM:saved.camera.targetM}},
    {camera:{...saved.camera,halfSpanM:null}},{camera:{...saved.camera,targetM:[0,0]}},
  ]) await assert.rejects(open(blob({...saved,...patch})),/Invalid|Stale|comment|tolerance/)
  await assert.rejects(open(new Blob(['{'])),/Invalid/)
  await assert.rejects(open(new Blob([new Uint8Array(1024*1024+1)])),/1 MiB/)
})

test('recheck rejects mismatched stored measurements and discards late results',async()=>{
  const {parts,saved,signal,measure}=await rollers()
  for (const patch of [{gapMM:1},{extentMM:201},{status:'crossing'}])
    await assert.rejects(openReview(parts,'B.2',blob({...saved,...patch}),signal,measure),/measurements/)
  const job=new AbortController()
  await assert.rejects(openReview(parts,'B.2',blob(saved),job.signal,async anchor=>{
    job.abort()
    return measure(anchor)
  }),/aborted/)
})

test('chunked geometry fingerprints include the final partial block and respect cancellation',async()=>{
  const {parts,draft,signal,measure}=await rollers()
  const original=await measure(draft)
  parts[0].positions=new Float32Array(9*30000)
  draft.cut=null
  const saved=await packReview(parts,draft,original,signal)
  const opened=await openReview(parts,'B.2',blob(saved),signal,measure)
  assert.equal(opened.draft.cut,null)
  parts[0].positions[parts[0].positions.length-1]=1
  await assert.rejects(openReview(parts,'B.2',blob(saved),signal,measure),/Stale/)
  await assert.rejects(packReview(parts,draft,original,AbortSignal.abort()),/aborted/)
})

import {receipt,compareReceipts} from '../src/sdk/review-receipt'
test('inspection comparison requires the same package and surfaces time and gap discrepancies',async()=>{
 const {parts,draft,saved,measure,signal}=await rollers()
 const local=await receipt(saved,await measure(draft),21)
 const opened=await openReview(parts,'B.2',blob(saved),signal,measure)
 const remote=await receipt(opened.packet,opened.result,23)
 const check=(v:unknown)=>compareReceipts(local,JSON.stringify(v))
 assert.equal(check(remote).timeDeltaS,2)
 assert.equal(check(remote).agree,true)
 assert.equal(check({...remote,gapMM:9}).agree,false)
 assert.throws(()=>check({...remote,elapsedSeconds:-1}))
 assert.throws(()=>check({...remote,revision:'C'}))
 const other=await receipt({...saved,camera:{...saved.camera,zoom:2}},opened.result,23)
 assert.throws(()=>check(other),/Different/)
 assert.doesNotMatch(JSON.stringify(local),/camera|comment|positions|Check the gap/)
})
