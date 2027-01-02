import test from 'node:test'
import assert from 'node:assert/strict'
import { solveFold, foldResultant } from '../src/lib/physics/strand'
import { captureMargin, createPressTest, nominal, type StitchSettings } from '../src/lib/stitch/press'
import { penPose, yarnRoute } from '../src/lib/stitch/path'
import { makeStitchYarn } from '../src/sdk/stitch-yarn'

const base={spanM:.004,radiusM:.000091,tensionN:.24,rigidityNm2:2e-9,guideM:0}
const near=(a:number,b:number,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)

test('equal tensions cancel through a straight seat and add around a full turn',()=>{
  near(foldResultant([[-1,0,0],[0,0,0],[1,0,0]],1),0)
  near(foldResultant([[0,1,0],[0,0,0],[0,0,-3]],1),Math.SQRT2)
  near(foldResultant([[0,1,0],[0,0,0],[0,0,0],[0,2,0]],1),2)
  assert.throws(()=>foldResultant([[0,1,0],[0,0,0]],0))
  assert.throws(()=>foldResultant([[0,1,0],[0,0,0],[0,0,0]],1))
  assert.throws(()=>foldResultant([[0,1,0],[0,0,0],[0,NaN,0]],1))
})

test('a pinned fold opens under bending and its reaction equals the gradient of stored energy',()=>{
  near(solveFold({...base,rigidityNm2:0}).freeM,0)
  const free=solveFold(base)
  assert.ok(free.freeM>.00005 && free.freeM<.00006)
  assert.ok(solveFold({...base,tensionN:.48}).freeM<free.freeM)
  const small=solveFold({...base,guideM:free.freeM/2})
  near(small.bendM,free.freeM)
  near(small.loadN,0)
  const y=.0004,h=1e-8
  function energy(guideM:number) {
    let arc=0
    for(let i=1;i<=8;i++){
      const d=Math.sin(Math.PI*i/8)-Math.sin(Math.PI*(i-1)/8)
      arc+=Math.hypot(base.spanM/8,guideM*d)
    }
    return solveFold({...base,guideM}).bendJ+2*base.tensionN*(arc-base.spanM)
  }
  const pushed=solveFold({...base,guideM:y})
  near(pushed.bendM,y)
  near(pushed.loadN,(energy(y+h)-energy(y-h))/(2*h))
  for(const bad of [{guideM:-1},{spanM:0},{tensionN:NaN},{radiusM:0},{rigidityNm2:-1}])
    assert.throws(()=>solveFold({...base,...bad}))
})

test('a jaw on an infinite extension of the strand cannot capture it',()=>{
  assert.ok(captureMargin(nominal,0,penPose(.31))>0)
  const off=penPose(.31)
  off.jaw=[.5,-9,0]
  assert.ok(captureMargin({...nominal,catcherMM:100},0,off)<0)
  off.jaw=[.5,-6,1]
  assert.ok(captureMargin(nominal,0,off)<0)
  for(const mode of ['cutA','cutB','original','misaligned'] as const) {
    const test=createPressTest(mode)
    for(let i=0;i<test.settings.steps;i++) test.step()
    assert.ok(!test.state.pose.captured && !test.state.pose.grip)
    const s=test.state, r=yarnRoute(0,s.phase,test.settings.thicknessMM,s.pose)
    assert.equal(r.eyeAt-r.seamEnd,2)
    assert.equal(r.gripLegs,0)
  }
})

function stroke(tuning:Partial<StitchSettings>) {
  const sim=createPressTest('revised',tuning)
  let force=0,opening=0
  for(let i=0;i<sim.settings.steps;i++) {
    const {phase,pose}=sim.step()
    force=Math.max(force,pose.spreaderN)
    if(phase>.665 && phase<.68) opening=pose.apertureMM
  }
  return {force,opening,s:sim.state}
}

test('keeper entry needs a free opening and sufficient spreading force',()=>{
  const coarse=stroke({steps:360}), fine=stroke({steps:720})
  assert.equal(coarse.s.completed,1)
  assert.equal(fine.s.completed,1)
  near(coarse.force,fine.force,.002)
  near(coarse.opening,fine.opening,.001)
  assert.ok(coarse.force>.6 && coarse.force<nominal.spreaderN)
  assert.ok(coarse.opening>.09 && coarse.opening<.11)
  assert.ok(stroke({bendNm2:0}).opening<0)
  for(const trial of [{bendNm2:0},{spreaderN:0},{spreaderN:.5}]) {
    const {s}=stroke(trial)
    assert.equal(s.failure,'Keeper could not enter loop')
    assert.equal(s.reloads,0)
    assert.equal(s.completed,0)
    assert.equal(s.feedMM,0)
  }
})

test('a weak jaw can catch the straight strand and still lose the loaded fold',()=>{
  const sim=createPressTest('weak')
  while(sim.state.phase<.32 && !sim.state.failure) sim.step()
  const caught=sim.state
  assert.ok(caught.pose.grip && !caught.thread.slip)
  assert.ok(caught.thread.loadN<caught.thread.tensionN)
  for(let i=0;i<sim.settings.steps;i++) sim.step()
  const lost=sim.state
  assert.ok(lost.phase>caught.phase)
  assert.ok(lost.thread.slip && lost.thread.loadN>lost.thread.gripN)
  assert.equal(lost.failure,'Thread slipped in jaws')
  assert.equal(lost.reloads,0)
  assert.equal(sim.step(),lost)
})

test('the yarn mesh follows the specified bend scale including the flexible limit',()=>{
  const yarn=makeStitchYarn()
  const route=yarnRoute(0,0,nominal.thicknessMM)
  const lengths=[route.freeMM,route.lockedMM]
  const positions=yarn.parts[0].positions
  yarn.update(route,0,.24,0)
  assert.ok(positions.every(Number.isFinite))
  const unrounded=positions.slice()
  yarn.update(route,0,.24,nominal.bendNm2)
  assert.ok(positions.every(Number.isFinite))
  assert.ok(positions.some((p,i)=>p!==unrounded[i]))
  yarn.update(route,0,0,0)
  assert.ok(positions.every((p,i)=>p===unrounded[i]))
  assert.deepEqual([route.freeMM,route.lockedMM],lengths)
  assert.throws(()=>yarn.update(route,0,.2,-1))
})
