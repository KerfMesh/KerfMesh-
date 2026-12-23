import test from 'node:test'
import assert from 'node:assert/strict'
import { centeredFrame, clearanceQuery, scanClearance, type MotionStudy, type RotationSweep } from '../src/sdk/engineering'

const frame = centeredFrame('arm',[0,0,0],'Z')
const study = { kind:'revolute',frame,angleRad:.2 } as const
const range = { kind:'revolute',startRad:0,endRad:Math.PI,samples:2 } as const
const arm = {id:'arm',positions:new Float32Array([1,0,0, 2,0,0, 1,0,1])}
const stop = {id:'stop',positions:new Float32Array([0,1,0, 0,2,0, 0,1,1])}
const input = clearanceQuery([arm,stop],study,[['arm','stop']])

function contact(result: RotationSweep | undefined, angle: number) {
  assert.ok(result?.status === 'contact',JSON.stringify(result))
  assert.ok(Math.abs(result.angleRad - angle) < 1e-7, String(result.angleRad))
  const [p,q] = result.ends
  assert.ok(Math.hypot(...p.map((v,i) => v-q[i])) <= 1e-9)
  return p
}

test('a zero-duration coplanar contact lies between clear endpoints at 90 degrees', () => {
  const before = arm.positions.slice()
  const [scan] = scanClearance(input,range).pairs
  assert.deepEqual(scan.readings.map(r=>r.status),['gap','gap'])
  assert.equal(scan.firstCrossing,undefined)
  const p = contact(scan.rotation,Math.PI/2)
  assert.ok(Math.abs(p[0]) < 1e-9 && p[1] >= 1-1e-9)
  contact(scanClearance({...input,pairs:[['stop','arm']]},{...range,startRad:Math.PI,endRad:0,samples:9}).pairs[0].rotation,Math.PI/2)
  assert.deepEqual(arm.positions,before)
  assert.equal(input.study,study)
  assert.equal(study.angleRad,.2)
})

test('first hit follows traversal across multiple stops and full revolutions', () => {
  const multiple = {...stop,positions:new Float32Array([...stop.positions.map(x=>-x),...stop.positions])}
  const q = clearanceQuery([arm,multiple],study,input.pairs)
  for (const sign of [1,-1]) {
    const path = {...range,endRad:sign*2*Math.PI}
    contact(scanClearance(q,path).pairs[0].rotation,sign*Math.PI/2)
  }
  contact(scanClearance(input,{...range,startRad:Math.PI/2}).pairs[0].rotation,Math.PI/2)
  contact(scanClearance(input,{...range,endRad:Math.PI/2}).pairs[0].rotation,Math.PI/2)
})

test('signed followers, two moving bodies, stationary pairs and shafts with equal rates', () => {
  const fixed = {...stop,id:'other'}
  const driven = {...study,link:{partId:'stop',originM:frame.originM,input:1,output:2,reverse:true}}
  const q = clearanceQuery([arm,stop,fixed],driven,[['arm','stop'],['arm','other']])
  const [a,b] = scanClearance(q,range).pairs
  contact(a.rotation,Math.PI/3)
  contact(b.rotation,Math.PI/2)
  const same = {...driven,link:{...driven.link,output:1,reverse:false}}
  assert.equal(scanClearance({...q,study:same},range).pairs[0].rotation?.status,'separated')
  const stationary = clearanceQuery([arm,stop,fixed],study,[['stop','other']])
  assert.equal(scanClearance(stationary,range).pairs[0].rotation?.status,'stationary')
})

test('offset pivot and a narrow miss remain independent of the requested sample count', () => {
  const shift = (mesh: typeof arm) => ({...mesh,positions:mesh.positions.map((n,i)=>i%3===0 ? n+5 : n)})
  const q = clearanceQuery([shift(arm),shift(stop)],{...study,frame:centeredFrame('arm',[5,0,0],'Z')},input.pairs)
  contact(scanClearance(q,range).pairs[0].rotation,Math.PI/2)
  const outside = {...stop,positions:stop.positions.map((n,i)=>i%3===1 ? n+1.00001 : n)}
  const miss = clearanceQuery([arm,outside],study,input.pairs)
  assert.equal(scanClearance(miss,range).pairs[0].rotation?.status,'separated')
})

test('excessive shaft speed returns unresolved, and invalid input fails before searching', () => {
  const fast: MotionStudy = {...study,link:{partId:'stop',originM:frame.originM,input:10000,output:1,reverse:true}}
  const [scan] = scanClearance({...input,study:fast},range).pairs
  assert.equal(scan.rotation?.status,'uncertain')
  assert.equal(scan.readings.length,2)
  assert.throws(()=>scanClearance(input,{...range,endRad:NaN}),/angles/)
  assert.throws(()=>scanClearance({...input,visible:['arm']},range),/hidden/)
})

test('a tangent at the middle of a curved arc is outside its endpoint chord', () => {
  const wall = {id:'stop',positions:new Float32Array([-1,2,-1, 1,2,-1, 0,2,1])}
  const q = clearanceQuery([arm,wall],study,input.pairs)
  const [scan] = scanClearance(q,{...range,startRad:Math.PI/2-.05,endRad:Math.PI/2+.05}).pairs
  assert.deepEqual(scan.readings.map(r=>r.status),['gap','gap'])
  assert.ok(scan.rotation?.status === 'contact')
  // A distance tolerance allows more angular error at a grazing contact.
  assert.ok(Math.abs(scan.rotation.angleRad-Math.PI/2) < 1e-5)
  assert.ok(Math.abs(scan.rotation.ends[0][1]-2) <= 1e-9)
})

test('a partial arc about a sloping cylinder axis uses the world-space pivot', () => {
  const cylinder = {...study,frame:{...frame,direction:[0,.6,.8] as const,reference:'Cylinder' as const}}
  const tilted = {id:'stop',positions:new Float32Array([0,0,-2, 0,3,-2, 0,0,1])}
  // A flat pointer starts in the radial/axis plane. Every point reaches x=0 at 90°.
  const pointer = {id:'arm',positions:new Float32Array([1,0,0, 2,0,0, 1,3,4])}
  const q = clearanceQuery([pointer,tilted],cylinder,input.pairs)
  contact(scanClearance(q,range).pairs[0].rotation,Math.PI/2)
})
