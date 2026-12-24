import test from 'node:test'
import assert from 'node:assert/strict'
import {beamCase,supportEnvelope,type BeamCase} from '../src/sdk/loads'
const beam:BeamCase={id:'fixture',version:1,units:'SI',restraints:['pin','roller'],spanM:4,
 uniformNpm:0,points:[{atM:2,downN:600}],section:{modulusPa:2e11,inertiaM4:1e-5,source:'Synthetic EI fixture'}}
test('centred force, uniform load and offset point reactions against closed forms under refinement',()=>{
 for(const s of [beam,{...beam,points:[],uniformNpm:150}]){
  const expected=s.uniformNpm?5*150*4**4/(384*2e6):600*4**3/(48*2e6)
  const coarse=beamCase(s,16),fine=beamCase(s,128)
  assert.equal(fine.leftN,300);assert.equal(fine.rightN,300)
  assert.equal(fine.forceResidualN,0);assert.equal(fine.momentResidualNm,0)
  assert.ok(Math.abs(fine.rows[128].downM-expected)<expected*.0001)
  assert.ok(fine.differenceM<coarse.differenceM/50)
  assert.ok(Math.abs(fine.rows.at(-1)!.downM)<1e-12)
 }
 assert.equal(beamCase({...beam,points:[{atM:1,downN:400}]}).rightN,100)
 assert.throws(()=>beamCase({...beam,section:{...beam.section,source:''}}))
 assert.throws(()=>beamCase({...beam,points:[{atM:5,downN:50}]}))
})
test('friction provenance is mandatory and sliding demand does not imply loss of support',()=>{
 const s={massKg:10,gravityMps2:10,spanX:2,spanZ:2,yawRad:0,comX:0,comZ:0,heightM:1}
 const p={first:'test block',second:'test plane',source:'analytic fixture',coefficient:.2}
 const loads=[{id:'x',forceX:30,forceZ:0},{id:'z',forceX:0,forceZ:-120}]
 const [x,z]=supportEnvelope(s,p,loads)
 assert.equal(x.across.left,35);assert.equal(x.sliding,true);assert.equal(x.status,'inside')
 assert.ok(Math.abs(z.along.right+10)<1e-10);assert.equal(z.status,'outside')
 assert.throws(()=>supportEnvelope(s,{...p,source:''},loads))
})
