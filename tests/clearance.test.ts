import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry } from 'three'
import { centeredFrame, clearanceQuery, meshClearance, type MotionStudy } from '../src/sdk/engineering'

const frame = centeredFrame('A',[0,0,0],'Z')
const still = { kind:'revolute', frame, angleRad:0 } as const
const flat = [0,0,0, 1,0,0, 0,1,0]
const vertical = [.25,.25,-1, .25,.25,1, .75,.25,1]
const mesh = (id:string, vertices:number[]) => ({ id,positions:new Float32Array(vertices) })
const inspect = (a:number[],b:number[],study:MotionStudy=still) =>
  meshClearance(clearanceQuery([mesh('A',a),mesh('B',b)],study,[['A','B']]))[0]

test('clearance uses posed surfaces, handles fixed parts and preserves original arrays', () => {
  const a = mesh('A',flat), b = mesh('B',flat.map((v,i) => i%3 === 2 ? 0.125 : v))
  const slide = { frame,kind:'prismatic',distanceM:.025 } as const
  const [gap] = meshClearance(clearanceQuery([a,b],slide,[['B','A']]))
  assert.equal(gap.status,'gap')
  assert.equal(gap.source,'mesh')
  assert.equal(gap.gapM,.1)
  assert.deepEqual(gap.ends.map(p => p[2]),[.125,.025])
  assert.deepEqual([...a.positions],flat)
})

test('strict interior crossings take precedence over an earlier contact', () => {
  assert.equal(inspect(flat,flat).status,'contact')
  assert.equal(inspect(flat,[0,0,0, 0,0,1, 1,0,0]).status,'contact')
  for (const row of [inspect(flat,vertical),inspect(vertical,flat),inspect(flat,[...flat,...vertical])]) {
    assert.equal(row.status,'crossing')
    assert.equal(row.gapM,0)
    assert.deepEqual(row.ends[0],row.ends[1])
    assert.equal(row.ends[0][2],0)
  }
  assert.equal(inspect(flat,vertical,{ ...still,angleRad:Math.PI }).status,'gap')
})

test('a fully enclosed part has a surface gap, never a solid clearance verdict', () => {
  const box = (size:number) => Array.from(new BoxGeometry(size,size,size).toNonIndexed().attributes.position.array)
  const result = inspect(box(2),box(1))
  assert.equal(result.status,'gap')
  assert.equal(result.gapM,.5)
})

test('reject missing or identical occurrences, degenerate and non-finite geometry, and oversized checks', () => {
  const a = mesh('A',flat)
  assert.throws(() => clearanceQuery([a],still,[['A','B']]))
  assert.throws(() => clearanceQuery([a],still,[['A','A']]))
  assert.throws(() => inspect(flat,[0,0,0]))
  assert.throws(() => inspect(flat,Array(9).fill(0)))
  assert.throws(() => inspect(flat,[NaN,...flat.slice(1)]))
  assert.throws(() => clearanceQuery([a,{id:'B',positions:new Float32Array(900000)}],still,[['A','B']]),/100,000/)
})
