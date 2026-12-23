import {strict as assert} from 'node:assert'
import test from 'node:test'
import {Vector3} from 'three'
import {conveyorFiles} from '../src/sdk/conveyor'
import {gltf} from '../src/sdk/gltf'
import {meshClearance,surfaceQuery,reviewInputs,reviewResult,type ClearanceReport} from '../src/sdk/engineering'
import {modelBounds,stage,release} from '../src/sdk/mesh-stage'
import {DocumentSession} from '../src/sdk/session'
import {sectionPlane} from '../src/sdk/inspection'
import {sectionCap} from '../src/sdk/section-cap'

const limits={axis:'z',nominalMM:200,toleranceMM:.1,minimumMM:7.5} as const
const pair=['A','B'] as const
const gap:ClearanceReport={pair,gapM:.008,source:'mesh',status:'gap',ends:[[0,0,0],[.008,0,0]]}

test('roller review isolates two occurrences, sections both rollers and measures the uncut parts',async()=>{
  const {file,files}=conveyorFiles()
  const parts=await gltf(await file.arrayBuffer(),file.name,1,
    await Promise.all(files.map(async f=>({name:f.name,bytes:await f.arrayBuffer()}))))
  const a=parts.find(p=>p.name==='Roller 5')!,b=parts.find(p=>p.name==='Roller 6')!
  const session=new DocumentSession({name:file.name,parts,sample:false})
  const original=parts[0].id
  session.edit(session.current,{type:'part',action:'hide',id:original})
  const prior=session.current
  const hidden=new Set(parts.filter(p=>p!==a && p!==b).map(p=>p.id))
  assert.ok(session.edit(prior,{type:'visibility',hidden}))
  const visible=parts.filter(p=>!session.current.hidden.has(p.id))
  assert.deepEqual(visible,[a,b])
  const scene=stage(parts,false)
  try {
    const plane=sectionPlane(scene.bounds,{axis:'z',fraction:.5,flipped:false})
    assert.ok(Math.abs(plane.constant)<1e-7)
    for (const part of visible) assert.equal(sectionCap(part.positions,2,0).status,'filled')
    const size=modelBounds(scene.next,a.id).getSize(new Vector3()).z*1000
    const ids=[a.id,b.id] as const
    const query=surfaceQuery(visible,[ids])
    assert.ok(!('study' in query))
    const [report]=meshClearance(query)
    const result=reviewResult(limits,ids,size,report)
    assert.ok(Math.abs(result.dimension.extentMM-200)<.001)
    assert.ok(Math.abs(result.clearance.gapMM-8)<.001)
    assert.ok(Math.abs(result.clearance.marginMM-.5)<.001)
    assert.equal(result.clearance.comparison,'Within limit')
    assert.equal(result.dimension.comparison,'Within limit')
    assert.equal(result.provenance.source,'mesh')
    assert.equal(result.provenance.toleranceMetres,null)
    assert.ok(Math.abs(new Vector3(...report.ends[0]).distanceTo(new Vector3(...report.ends[1]))-report.gapM)<1e-10)
    assert.ok(session.edit(session.current,{type:'undo'}))
    assert.deepEqual(session.current.hidden,prior.hidden)
  } finally {scene.materials.dispose();scene.next.forEach(release);session.dispose()}
})

test('undersize, oversize and insufficient gaps have independent outcomes and signed deviations',()=>{
  for (const size of [199,201]) {
    const result=reviewResult({...limits,minimumMM:9},pair,size,gap)
    assert.equal(result.dimension.comparison,'Outside limit')
    assert.equal(result.dimension.deviationMM,size-200)
    assert.equal(result.clearance.comparison,'Outside limit')
    assert.equal(result.clearance.marginMM,-1)
  }
  const edge=reviewResult({...limits,minimumMM:8},pair,200.1,gap)
  assert.equal(edge.clearance.comparison,'At limit')
  assert.equal(edge.dimension.comparison,'At limit')
})

test('contact and crossing cannot be reported as acceptable zero clearance',()=>{
  for (const status of ['contact','crossing'] as const) {
    const r=reviewResult({...limits,minimumMM:0},pair,200,{...gap,status,gapM:0})
    assert.equal(r.clearance.comparison.toLowerCase(),status)
  }
})

test('reject mismatched IDs, hidden parts, excessive triangle count and invalid tolerances',()=>{
  const positions=new Float32Array(9)
  const a={id:'A',positions},b={id:'B',positions}
  assert.throws(()=>surfaceQuery([a],[pair]),/visible/)
  assert.throws(()=>surfaceQuery([a,b],[['A','A']]),/different/)
  assert.throws(()=>surfaceQuery([a,{...b,positions:new Float32Array(900000)}],[pair]),/100,000/)
  assert.throws(()=>meshClearance({...surfaceQuery([a,b],[pair]),visible:['B']}),/hidden/)
  assert.throws(()=>reviewResult(limits,['B','A'],200,gap),/changed/)
  for (const invalid of [{nominalMM:0},{nominalMM:NaN},{minimumMM:-1},{toleranceMM:Infinity},{toleranceMM:-.1}])
    assert.throws(()=>reviewInputs({...limits,...invalid}))
  assert.throws(()=>reviewResult(limits,pair,NaN,gap))
})
