import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {nestPanels} from '../src/sdk/panels'
import {cabinetCuts} from '../src/addins/interior/cutting'
import {sample,takeoff} from '../src/addins/interior/design'
import {beamReport,conduction,bearingStudy,type BeamRequest} from '../src/sdk/beam-report'
import {studyBeam} from '../src/sdk/beam-worker'
import {arcWitness} from '../src/sdk/analytic'
import {comparePicks,type PickReport} from '../src/sdk/pick-audit'
import {declarations,duplicates} from '../src/sdk/exchange-audit'
import {orthogonalRoute} from '../src/sdk/routing'
const stock={widthMm:100,heightMm:60,kerfMm:3}
test('sheet packing respects grain, kerf, bounds and oversize pieces',()=>{
 const pieces=[{id:'a',widthMm:40,heightMm:90},{id:'b',widthMm:90,heightMm:18}]
 assert.equal(nestPanels(pieces,stock,true).oversize.length,1)
 assert.equal(nestPanels(pieces,stock).sheets,2)
 assert.equal(nestPanels(pieces,{...stock,kerfMm:2}).sheets,1)
 assert.throws(()=>nestPanels(pieces.concat(pieces),stock))
 assert.throws(()=>nestPanels([],{...stock,kerfMm:-1}))
})
test('cut list reconciles with the actual cabinet allowance, no overlap or charges for existing pieces',()=>{
 const d=sample(),plan=cabinetCuts(d)
 const allowance=takeoff(d).filter(u=>u.part===d.parts[0].id&&u.sku==='Ply 18 mm').reduce((n,u)=>n+u.quantity,0)
 assert.ok(Math.abs(allowance-plan.areaMm2/1e6)<1e-8)
 assert.equal(plan.cuts.length,13)
 for(const a of plan.cuts){
  assert.ok(a.x+a.widthMm<=2440&&a.y+a.heightMm<=1220)
  for(const b of plan.cuts.filter(b=>b!==a&&b.sheet===a.sheet))
   assert.ok(a.x+a.widthMm+3<=b.x||a.y+a.heightMm+3<=b.y||b.x+b.widthMm+3<=a.x||b.y+b.heightMm+3<=a.y)
 }
 d.parts[0].existing=true
 assert.equal(cabinetCuts(d).sheets,0)
})
const fixture:BeamRequest={revision:5,study:{version:1,id:'B',units:'SI',spanM:2,restraints:['pin','roller'],points:[],
 uniformNpm:10,section:{inertiaM4:1e-4,modulusPa:1e8,source:'analytical case'}},
 material:{name:'test',version:'2026',densityKgM3:1000,areaM2:.01}}
test('static and bare first mode compared with closed forms, material copy and result refinement',()=>{
 const r=beamReport(fixture)
 assert.deepEqual(r.reactionsN,[10,10])
 assert.equal(r.equilibrium.forceN,0)
 assert.equal(r.equilibrium.momentNm,0)
 assert.ok(Math.abs(r.peakM-5*10*16/(384*1e4))<1e-8)
 assert.ok(Math.abs(r.firstHz-12.41823533)<1e-7)
 assert.equal(r.bands[16].relative,1)
 assert.equal(r.bands.length,33)
 assert.ok(r.refinementM<1e-7)
 assert.notEqual(r.material,fixture.material)
 assert.throws(()=>beamReport({...fixture,material:{...fixture.material,version:''}}))
 const a=bearingStudy([100,-12],[.001,.01])
 assert.equal(a[0].meanPa,100000);assert.equal(a[1].meanPa,null)
 assert.throws(()=>bearingStudy([1,1],[0,.01]))
})
test('steady thermal layers preserve sign, units and provenance',()=>{
 const layers=[{thicknessM:.1,conductivityWmK:.2,source:'A'},{thicknessM:.25,conductivityWmK:.5,source:'B'}]
 assert.equal(conduction(layers,10,5).watts,50)
 assert.equal(conduction(layers,10,-5).watts,-50)
 assert.throws(()=>conduction([],1,1))
 assert.throws(()=>conduction([{...layers[0],source:''}],1,1))
})
test('worker rejects stale replies and terminates after abort, failure and completion',async()=>{
 const old=globalThis.Worker
 let stops=0,last:Fake
 class Fake{
  onmessage!:(e:{data:unknown})=>void
  constructor(){last=this}
  postMessage(){}
  terminate(){stops++}
 }
 globalThis.Worker=Fake as unknown as typeof Worker
 try{
  const ctl=new AbortController()
  const stale=studyBeam(fixture,ctl.signal)
  last!.onmessage({data:{result:{revision:10}}});await assert.rejects(stale)
  const ok=studyBeam(fixture,ctl.signal);last!.onmessage({data:{result:beamReport(fixture)}})
  assert.equal((await ok).revision,5)
  const cancelled=studyBeam(fixture,ctl.signal);ctl.abort();await assert.rejects(cancelled)
  await assert.rejects(studyBeam(fixture,ctl.signal))
  assert.equal(stops,3)
 }finally{globalThis.Worker=old}
})
test('finite arc endpoints, non-planar projection and invalid frame',()=>{
 const a=arcWitness([0,1,2],[0,0,0],[1,0,0],[0,1,0],1,Math.PI)
 assert.equal(a.distanceM,2)
 assert.equal(arcWitness([2,-1,0],[0,0,0],[1,0,0],[0,1,0],1,Math.PI/2).angleRad,0)
 assert.throws(()=>arcWitness([0,0,0],[0,0,0],[1,0,0],[1,0,0],1,Math.PI))
})
test('STEP declaration hints ignore strings and comments and separate ambiguous paths',async()=>{
 const actual=await declarations(new Blob([readFileSync('public/step/spacing.step')]))
 assert.deepEqual(actual.units,['mm'])
 const h=await declarations(new Blob(["ISO-10303-21; /*COLOUR_RGB( */ 'COLOUR_RGB(' COLOUR_RGB('',1,1,0);"+' '.repeat(530000)]))
 assert.equal(h.colors,1);assert.ok(h.truncated)
 assert.deepEqual(duplicates([{name:'A'},{name:'A'},{name:'A',groups:[{name:'G'}]}]),{repeated:2,ambiguous:1})
})
test('matched and reversed witnesses across CPU/GPU reports, different parts reject',()=>{
 const a:PickReport={version:1,pixelRatio:2,backend:'CPU',display:'wire',pair:[{part:'A',pointM:[0,0,0]},{part:'B',pointM:[1,0,0]}]}
 const b:PickReport={...a,backend:'WebGL',pair:[a.pair[1],{part:'A',pointM:[.002,0,0]}]}
 assert.deepEqual(comparePicks(a,b),{maxDeviationM:.002,reversed:true,sameBackend:false,sameDisplay:true})
 b.pair[1].part='C';assert.throws(()=>comparePicks(a,b))
})
test('route chooses an unobstructed order or names the blockers, radius included',()=>{
 const route=orthogonalRoute([0,0,0],[2,2,0],[{id:'beam',min:[1,0,0],max:[1.5,.5,1]}],.1,.1)
 assert.deepEqual(route.points,[[0,0,0],[0,2,0],[2,2,0]])
 assert.equal(route.lengthM,4);assert.equal(route.bends,1)
 const failed=orthogonalRoute([0,0,0],[2,0,0],[{id:'beam',min:[1,.15,0],max:[1.5,.5,1]}],.1,.1)
 assert.deepEqual(failed.blockers,['beam']);assert.ok(!failed.resolved)
})
