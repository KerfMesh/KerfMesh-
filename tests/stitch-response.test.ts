import test from 'node:test'
import assert from 'node:assert/strict'
import { translator,loopSlide } from '../src/lib/physics/response'
import { createPressTest, captureMargin, type Experiment } from '../src/lib/stitch/press'

test('damped cloth support reaches static equilibrium and cannot escape a hard stop',()=>{
  const patch=translator(.00012,850,8,-.0008,.0008)
  for(const sign of [1,-1]) {
    for(let i=0;i<100;i++) patch.step(.19*sign,1/300)
    assert.ok(Math.abs(patch.displacementM-sign*.19/850)<1e-10)
    assert.equal(patch.step(50*sign,1/300),sign*.0008)
    assert.equal(patch.speedMps,0)
  }
  assert.throws(()=>patch.step(Infinity,.1))
  assert.throws(()=>patch.step(1,0))
  assert.throws(()=>translator(0,5,6,-1,1))
  assert.throws(()=>loopSlide(NaN,.1,1))
})

test('two strand tensions must overcome drag before a loop can move',()=>{
  const slide=loopSlide(.0024,.1,3)
  assert.equal(slide(-1,.01),0)
  assert.equal(slide(.05,.01),0)
  const partial=slide(.15,.01)
  assert.ok(partial>.27 && partial<.28)
  assert.equal(slide(.15,.1),1)
})

function at(step:number,mode:Experiment='revised',supportNm=850) {
  const test=createPressTest(mode,{supportNm})
  for(let i=0;i<step;i++) test.step()
  assert.equal(test.state.failure,'')
  return test
}

test('swatch follows the shaft, changing pickup clearance and the loaded thread path',()=>{
  const test=at(112),down=test.state.pose.flex[0],up=at(159).state.pose.flex[0]
  assert.ok(down>.22 && up<-.22)
  const stiffer=at(112,'revised',1700)
  assert.ok(Math.abs(stiffer.state.pose.flex[0]-down/2)<.001)
  assert.notEqual(stiffer.state.thread.pathM,test.state.thread.pathM)
  const flat=captureMargin(test.settings)
  assert.ok(captureMargin(test.settings,down)<flat)
  assert.ok(captureMargin(test.settings,down)>0)
  assert.ok(Math.abs(at(240).state.pose.flex[0])<.001)
})

test('drag delays release and closure at identical cam positions and can stall the second stitch',()=>{
  const a=at(289).state,b=at(289,'snag').state
  assert.deepEqual(a.pose.jaw,b.pose.jaw)
  assert.ok(a.pose.release>b.pose.release && b.pose.release>0)
  const slow=at(583,'snag')
  assert.ok(at(583).state.pose.seat>slow.state.pose.seat)
  for(let i=0;i<100;i++) slow.step()
  assert.equal(slow.state.failure,'Previous loop still open')
  assert.equal(slow.state.reloads,1)
  assert.equal(slow.state.completed,1)
})

test('substeps resolve rupture without applying the rupture load across a full time step',()=>{
  function press(steps:number) {
    const test=createPressTest('revised',{steps})
    let peak=0
    assert.equal(test.state.pickupMarginMM,null)
    for(let i=0;i<steps;i++) peak=Math.max(peak,...test.step().pose.flex)
    assert.equal(test.state.failure,'')
    assert.ok(Math.abs(test.state.pickupMarginMM!-.0157)<.0001)
    return peak
  }
  const coarse=press(360),fine=press(720)
  assert.ok(fine>.30 && fine<.36)
  assert.ok(Math.abs(coarse-fine)<.005)
})
