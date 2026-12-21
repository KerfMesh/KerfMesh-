import test from 'node:test'
import assert from 'node:assert/strict'
import { dimensionTriangle } from '../src/sdk/geometry/dimension'
import { evaluate, type Pick } from '../src/sdk/geometry/features'
import { badges, corner, formatLength } from '../src/viewer/dimensions'

function pair(a: Pick, b: Pick) {
  const result = evaluate({a,b})
  assert.ok('analysis' in result)
  return result.analysis
}

test('normal, in-plane offset and diagonal for a 3-4-5 triangle in either direction', () => {
  const a: Pick = { kind:'surface', index:0, point:[0,0,0], normal:[0,0,1] }
  const b: Pick = { kind:'vertex', index:0, point:[0.003,0,0.004], normal:[1,0,0] }
  const analysis = pair(a,b)
  const left = dimensionTriangle(analysis,'toA')!, right = dimensionTriangle(analysis,'toB')!
  assert.deepEqual([left.foot,left.offsetMM,left.diagonalMM],[0,3,5])
  assert.deepEqual([right.foot,right.offsetMM,right.diagonalMM],[1,4,5])
  assert.equal(dimensionTriangle(analysis,'common'),undefined)
})

test('noncoplanar part anchor uses the selected facet plane, and no foot means no triangle', () => {
  const a: Pick = { kind:'part', index:1, point:[0,0,2],
    positions:new Float32Array([0,0,0, 10,0,0, 0,10,0, 0,0,2, 1,0,2, 0,1,2]) }
  const b: Pick = { kind:'surface', index:0, point:[3,4,12] }
  const triangle = dimensionTriangle(pair(a,b),'toA')!
  assert.deepEqual(triangle.base,[0,0,0])
  assert.equal(triangle.offsetMM,5000)
  assert.equal(triangle.diagonalMM,13000)
  assert.equal(dimensionTriangle(pair(a,{...b,point:[11,11,2]}),'toA'),undefined)
})

test('common normal chooses the longer base and keeps millimetres', () => {
  const a: Pick = { kind:'edge', point:[1,0,0], index:0,positions:new Float32Array([0,0,0, 5,0,0, 0,1,0]) }
  const b: Pick = { kind:'edge', point:[2,3,4], index:0,positions:new Float32Array([2,0,4, 2,5,4, 3,0,4]) }
  const t = dimensionTriangle(pair(a,b),'common')!
  assert.deepEqual([t.foot,t.offsetMM,t.diagonalMM],[1,3000,5000])
})

test('labels avoid collisions and edge-on or collapsed triangles omit the square', () => {
  const f = {x:180,y:320}, s = {x:180,y:120}, b = {x:330,y:320}
  const frame = {width:520,height:680,tray:180}
  const values = ['4.00 mm','3.00 mm','5.00 mm']
  assert.equal(corner(f,s,b,4,3),'180,310 190,310 190,320')
  assert.equal(badges(frame,[f,s,b],values).length,3)
  assert.equal(corner(f,s,f,4,0),'')
  assert.equal(corner(f,s,{x:180,y:400},4,3),'')
  assert.deepEqual(badges(frame,[f,s,f],values),[])
  assert.deepEqual(badges({...frame,height:200},[f,s,b],values),[])
  assert.equal(formatLength(25.4,'in',3),'1.000')
  assert.equal(formatLength(-0.0001,'mm',2),'0.00')
})
