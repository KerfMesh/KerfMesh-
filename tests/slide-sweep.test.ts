import test from 'node:test'
import assert from 'node:assert/strict'
import { centeredFrame, clearanceQuery, scanClearance, type SlideSweep } from '../src/sdk/engineering'

const frame = centeredFrame('A',[0,0,0],'Z')
const study = {kind:'prismatic',frame,distanceM:.04} as const
const range = {kind:'prismatic',startM:-.01,endM:.01,samples:2} as const
const a = {id:'A',positions:new Float32Array([0,0,0, 1,0,0, 0,1,0])}
const foil = {id:'B',positions:new Float32Array([.2,.2,-.001, .2,.2,.001, .6,.2,.001])}
const query = clearanceQuery([a,foil],study,[['A','B']])

function contact(sweep: SlideSweep | undefined,expected: number) {
  assert.ok(sweep?.status === 'contact')
  assert.ok(Math.abs(sweep.distanceM - expected) < 1e-9, String(sweep.distanceM))
  const [p,q] = sweep.ends
  assert.ok(Math.hypot(...p.map((x,i)=>x-q[i])) <= 1e-9)
  return sweep.ends
}

test('two clear samples bracket a thin foil, with different entry points in reverse', () => {
  const before = a.positions.slice()
  const [pair] = scanClearance(query,range).pairs
  assert.deepEqual(pair.readings.map(r=>r.status),['gap','gap'])
  assert.equal(pair.firstCrossing,undefined)
  const [p] = contact(pair.sweep,-.001)
  assert.ok(Math.abs(p[2] + .001) < 1e-9)
  const reversed = scanClearance({...query,pairs:[['B','A']]},{...range,startM:.01,endM:-.01,samples:7})
  const [,q] = contact(reversed.pairs[0].sweep,.001)
  assert.ok(Math.abs(q[2] - .001) < 1e-9)
  assert.deepEqual(a.positions,before)
  assert.equal(study.distanceM,.04)
})

test('initial overlap, endpoint contact, static pairs and a near miss remain distinct', () => {
  const plane = {id:'C',positions:a.positions.map((x,i)=>i%3===2 ? .0625 : x)}
  const input = clearanceQuery([a,foil,plane],study,[['A','B'],['A','C'],['B','C']])
  const [first,last,still] = scanClearance(input,{...range,startM:0,endM:.0625}).pairs
  contact(first.sweep,0)
  contact(last.sweep,.0625)
  assert.equal(still.sweep?.status,'stationary')
  assert.equal(scanClearance(input,{...range,endM:.062499}).pairs[1].sweep?.status,'separated')
})

test('coplanar edge touch uses in-plane separation and ignores disjoint overlapping bounds', () => {
  const slide = {...study,frame:centeredFrame('A',[0,0,0],'X')}
  const b = {id:'B',positions:new Float32Array([.625,.4375,0, 1,.4375,0, .625,1,0])}
  const input = clearanceQuery([a,b],slide,[['A','B']])
  assert.equal(scanClearance(input,range).pairs[0].sweep?.status,'separated')
  contact(scanClearance(input,{...range,endM:.1}).pairs[0].sweep,.0625)
})

test('oblique cylinder slide finds earliest of unordered faces across bounding tree leaves', () => {
  const slide = {...study,frame:{...frame,reference:'Cylinder' as const,direction:[.6,0,.8] as const}}
  const planes = [8,7,6,5,4,3,1,2].flatMap(n=>Array.from(a.positions,(x,i)=>i%3===2 ? n/1024 : x))
  const input = clearanceQuery([a,{id:'B',positions:new Float32Array(planes)}],slide,[['A','B']])
  contact(scanClearance(input,range).pairs[0].sweep,1/1024/.8)
  assert.equal(scanClearance({...query,study:{kind:'revolute',frame,angleRad:0}},
    {kind:'revolute',startRad:0,endRad:1,samples:2}).pairs[0].sweep,undefined)
})

test('large world offsets withhold a sweep verdict and malformed meshes fail validation', () => {
  const far = {...foil,positions:foil.positions.map(x=>x+2000)}
  assert.equal(scanClearance({...query,surfaces:[a,far]},range).pairs[0].sweep?.status,'uncertain')
  far.positions[0] = NaN
  assert.throws(()=>scanClearance({...query,surfaces:[a,far]},range),/coordinates/)
})
