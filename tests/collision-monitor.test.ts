import test from 'node:test'
import assert from 'node:assert/strict'
import { movingPairs, priorityReading } from '../src/viewer/collision-monitor'
import type { ClearanceReport } from '../src/sdk'

test('check moving parts against each other and stationary parts once, excluding fixed pairs', () => {
  const ids = ['a','b','c','d']
  assert.deepEqual(movingPairs(ids,['a','c'],5),[
    ['a','b'],['a','c'],['a','d'],['c','b'],['c','d']
  ])
  assert.deepEqual(movingPairs(ids,['b'],3),[['b','a'],['b','c'],['b','d']])
  assert.throws(() => movingPairs(ids,['a','c'],4), /Choose a pair/)
})

test('a crossing takes priority over contact, then the smallest gap', () => {
  const row = (status: ClearanceReport['status'], gapM = 0): ClearanceReport =>
    ({status,gapM,source:'mesh',pair:['a','b'],ends:[[0,0,0],[0,0,gapM]]})
  const small = row('gap',0.001), large = row('gap',0.002)
  const touch = row('contact'), crossing = row('crossing')
  assert.equal(priorityReading([large,small]),small)
  assert.equal(priorityReading([large,touch,small]),touch)
  assert.equal(priorityReading([touch,crossing,small]),crossing)
})
