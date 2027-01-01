import assert from 'node:assert/strict'
import test from 'node:test'
import { createFilament, type FilamentState } from '../src/lib/physics/filament'

function near(actual:number, expected:number, tolerance=1e-10) {
  assert.ok(Math.abs(actual-expected)<=tolerance,actual+' vs '+expected)
}
function balance(initialM:number,s:FilamentState) {
  near(initialM+s.paidM+s.extensionM,s.pathM+s.lockedM+s.takeUpM+s.slackM)
  assert.ok(s.slackM>=0 && s.extensionM>=0 && s.tensionN>=0 && s.spoolN>=0)
  near(s.slackM*s.extensionM,0)
}

test('Hooke response, spring take-up travel, hard stop and loose return conserve thread',()=>{
  const model=createFilament(.10,{preloadN:.1,stiffnessNm:500,takeUpRateNm:20,
    takeUpCapacityM:.010,guideMu:0,brakeNm:1,breakN:5})
  const start=model.state
  const step=(pathM:number)=>model.step(pathM,0,1/240)
  near(start.tensionN,.1)
  near(start.takeUpM,.010)
  near(model.initialM,.1098)
  const pulled=step(.1052)
  // 5 mm route released, 0.2 mm further stretch at T = 0.1 + 0.005*20.
  near(pulled.spoolN,.2)
  near(pulled.tensionN,.2)
  near(pulled.takeUpM,.005)
  near(pulled.strokeM,.0025)
  near(pulled.extensionM,.0004)
  const stop=step(.111)
  near(stop.takeUpM,0)
  near(stop.tensionN,.6)
  const loose=step(.097)
  near(loose.takeUpM,.010)
  near(loose.slackM,.0028)
  near(loose.tensionN,0)
  near(loose.paidM,0)
  const reset=step(.10)
  near(reset.tensionN,.1)
  near(reset.peakN,.6)
  for (const s of [start,pulled,stop,loose,reset]) balance(model.initialM,s)
  assert.ok(Object.isFrozen(start) && Object.isFrozen(model.settings))
})

test('guide sticks between the forward and reverse capstan limits',()=>{
  const model=createFilament(.10,{preloadN:.2,guideMu:Math.log(2),wrapRad:1,stiffnessNm:500,
    takeUpCapacityM:0,brakeNm:1})
  const step=(pathM:number)=>model.step(pathM,0,1/240)
  const stick=step(.1001)
  near(stick.spoolN,.2)
  near(stick.tensionN,.3)
  near(stick.guideM,0)
  const forward=step(.1008)
  near(forward.spoolN,.4)
  near(forward.tensionN,.8)
  near(forward.guideM,.0002)
  const held=step(.1005)
  near(held.guideM,forward.guideM)
  const reverse=step(.10)
  near(reverse.spoolN,2*reverse.tensionN)
  assert.ok(reverse.guideM<held.guideM)
  for (const s of [stick,forward,held,reverse]) balance(model.initialM,s)
})

test('rim force balance, dry brake, finite supply and no rewind',()=>{
  // The rim sees mass .01 kg, dry drag .1 N and viscous drag .2 N s/m.
  const model=createFilament(.1,{preloadN:0,stiffnessNm:100,radiusM:.01,inertiaKgM2:1e-6,
    guideMu:0,takeUpCapacityM:0,brakeNm:.001,dampingNsM:.2,supplyM:.003})
  near(model.step(.1005,0,.01).paidM,0)
  const first=model.step(.105,0,.01)
  // At h=.01 s: .01v/h = 100(.005-hv) - .1 - .2v.
  near(first.speedMps,.4/2.2)
  near(first.paidM,.01*first.speedMps)
  assert.equal(first.empty,false)
  const last=model.step(.11,0,.01)
  near(last.paidM,.003)
  assert.equal(last.empty,true)
  near(last.speedMps,0)
  near(last.tensionN,.7)
  const back=model.step(.1,0,.01)
  near(back.paidM,.003)
  near(back.slackM,.003)
  near(back.tensionN,0)
  for (const s of [first,last,back]) balance(model.initialM,s)
})

test('grip threshold depends on loaded legs, rupture freezes first failed state',()=>{
  const model=createFilament(.1,{preloadN:0,guideMu:0,brakeNm:1,takeUpCapacityM:0,
    stiffnessNm:100,jawMu:.25,jawNormalN:1,breakN:.8})
  const fold=model.step(.103,0,.005,2)
  near(fold.gripN,.5)
  near(fold.loadN,.6)
  assert.ok(fold.slip && !fold.broken)
  const free=model.step(.103,0,.005)
  assert.ok(!free.slip)
  const torn=model.step(.109,0,.005)
  assert.ok(torn.broken)
  assert.equal(model.step(.1,0,.005),torn)
})

function repeat(steps:number,presses:number){
  const model=createFilament(.12)
  const h=1/steps
  let released=0
  for(let n=0;n<presses;n++){
    const before=model.state
    for(let i=1;i<=steps;i++){
      const t=i/steps
      // Transient 14 mm draw plus a net 16 mm per press. Lock material
      // only as the working route releases the same length at the boundary.
      const length=.12+.014*Math.sin(Math.PI*t)**2+.016*t
      const state=model.step(length,.016*n,h,2)
      balance(model.initialM,state)
      assert.ok(!state.slip && !state.broken && !state.empty)
      assert.ok(state.slackM<1e-12)
      assert.ok(state.paidM>=before.paidM && state.takeUpM<=model.settings.takeUpCapacityM)
      released=Math.max(released,state.strokeM)
    }
    if(n>1) near(model.state.paidM-before.paidM,.016,1e-8)
  }
  const end=model.step(.12,.016*presses,h)
  balance(model.initialM,end)
  return {...end,released}
}

test('repeated laydown conserves relaxed material and converges at half steps',()=>{
  const coarse=repeat(240,12), fine=repeat(480,12), reference=repeat(960,12)
  near(coarse.lockedM,.192)
  assert.ok(coarse.released>.004 && coarse.released<.006)
  assert.ok(coarse.paidM>.18 && coarse.paidM<coarse.lockedM)
  for(const key of ['paidM','peakN','released'] as const) {
    const error=Math.abs(coarse[key]-reference[key])
    assert.ok(error/reference[key]<.005)
    assert.ok(Math.abs(fine[key]-reference[key])<=error)
  }
})

test('reject nonphysical inputs and seam rollback without partial steps',()=>{
  for (const tuning of [{inertiaKgM2:0},{brakeNm:NaN},{stiffnessNm:-1},{jawMu:Infinity},{wrapRad:-1}])
    assert.throws(()=>createFilament(.1,tuning))
  const model=createFilament(.1)
  const before=model.step(.099,.001,.01)
  for (const args of [[.1,0,.01],[.1,.001,0],[.1,.001,NaN],[Infinity,.001,.01],[.1,.001,.01,3]])
    assert.throws(()=>model.step(args[0],args[1],args[2],args[3]))
  assert.equal(model.state,before)
})
