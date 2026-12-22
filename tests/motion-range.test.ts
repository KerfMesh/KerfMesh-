import test from 'node:test'
import assert from 'node:assert/strict'
import { centeredFrame, clearanceQuery, scanClearance, type MotionRange } from '../src/sdk/engineering'

const frame = centeredFrame('A',[0,0,0],'Z')
const study = { kind:'prismatic', frame, distanceM:.04 } as const
const a = { id:'A', positions:new Float32Array([0,0,0, 1,0,0, 0,1,0]) }
const plane = (id:string, z:number) => ({ id, positions:a.positions.map((n,i) => i % 3 === 2 ? z : n) })
const foil = (id:string, z:number) => ({ id, positions:new Float32Array([.2,.2,z-.001, .2,.2,z+.001, .6,.2,z+.001]) })
const input = clearanceQuery([a,foil('B',0)],study,[['A','B']])
const range = { kind:'prismatic', startM:-.01, endM:.01, samples:3 } as const

test('a narrow crossing can fall between clear endpoints and appear on refinement', () => {
  const coarse = scanClearance(input,{...range,samples:2})
  assert.deepEqual(coarse.pairs[0].readings.map(r=>r.status),['gap','gap'])
  assert.equal(coarse.pairs[0].firstCrossing,undefined)
  const counts: number[] = []
  const result = scanClearance(input,range,n => counts.push(n))
  assert.deepEqual(counts,[1,2,3])
  assert.deepEqual(result.pairs[0].readings.map(r=>r.status),['gap','crossing','gap'])
  assert.equal(result.pairs[0].firstCrossing,1)
  assert.equal(result.pairs[0].minimum,1)
  assert.equal(result.pairs[0].readings[1].ends[0][2],0)
  assert.equal(input.study,study)
  assert.equal(study.distanceM,.04)
})

test('reverse traversal keeps first crossing separate from earlier zero-gap contact', () => {
  const surface = { id:'B',positions:new Float32Array([...plane('C',.0625).positions,...foil('D',0).positions]) }
  const query = clearanceQuery([a,surface,plane('E',.125)],study,[['A','B'],['A','E']])
  const result = scanClearance(query,{...range,startM:.0625,endM:-.0625})
  assert.deepEqual(result.poses.map(p=>p.kind === 'prismatic' && p.distanceM),[.0625,0,-.0625])
  const [b,e] = result.pairs
  assert.deepEqual(b.readings.map(r=>r.status),['contact','crossing','gap'])
  assert.equal(b.minimum,0)
  assert.equal(b.firstCrossing,1)
  assert.equal(e.readings[e.minimum].gapM,.0625)
  assert.equal(e.firstCrossing,undefined)
})

test('pin both limits, choose first equal minimum and keep fixed surfaces at rest', () => {
  const query = clearanceQuery([a,plane('B',.125),plane('C',.25)],study,[['A','B'],['B','C']])
  const result = scanClearance(query,{...range,startM:-.1,endM:.1,samples:61})
  assert.equal(result.poses.length,61)
  assert.deepEqual(result.poses.at(-1),{...study,distanceM:.1})
  assert.equal(result.pairs[0].minimum,60)
  assert.ok(Math.abs(result.pairs[0].readings[60].gapM - .025) < 1e-12)
  assert.equal(result.pairs[1].minimum,0)
  assert.ok(result.pairs[1].readings.every(r => r.gapM === .125))
})

test('reject unsafe, ambiguous or over-budget range requests before progress', () => {
  const invalid: MotionRange[] = [
    {...range,startM:NaN},{...range,endM:Infinity},{...range,startM:-.101},{...range,endM:range.startM},
    ...[1,2.1,62,NaN].map(samples=>({...range,samples})),
    {kind:'revolute',startRad:0,endRad:1,samples:2}
  ]
  for (const value of invalid) assert.throws(()=>scanClearance(input,value))
  const rotation = {...input,study:{kind:'revolute',frame,angleRad:0} as const}
  assert.throws(()=>scanClearance(rotation,{kind:'revolute',startRad:0,endRad:7,samples:3}),/angles/)
  const large = clearanceQuery([a,{id:'B',positions:new Float32Array(9 * 20000)}],study,[['A','B']])
  assert.throws(()=>scanClearance(large,{...range,samples:50}),/Reduce samples/)
})
