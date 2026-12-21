import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { evaluate, preview, type Pick, type XYZ } from '../src/sdk/geometry/features'
import { sample } from '../src/sdk/sample'

const plate = new Float32Array([0,0,0, 4,0,0, 4,4,0, 0,0,0, 4,4,0, 0,4,0])
function pick(kind: Pick['kind'], point: XYZ, positions: Float32Array = plate, index = 0): Pick {
  return { kind,point,index,positions,normal:[0,0,1] }
}
function check(a: Pick,b: Pick,cut?: { normal: XYZ; constant: number }) {
  const r = evaluate({a,b,cut})
  assert.ok('ends' in r)
  return r
}
function distance(pair?: [XYZ,XYZ]) {
  assert.ok(pair)
  return new Vector3(...pair[0]).distanceTo(new Vector3(...pair[1]))
}
test('finite gap and both projection directions differ outside a segment', () => {
  const a = pick('edge',[1,0.1,0]), b = pick('vertex',[7,4,3])
  const r = check(a,b)
  assert.equal(distance(r.ends), Math.sqrt(34))
  assert.deepEqual(r.analysis.toA.ends, [[7,0,0],b.point])
  assert.equal(r.analysis.toA.extended,true)
  assert.equal(distance(r.analysis.toA.ends),5)
  assert.equal(distance(r.analysis.toB.ends),3)
  assert.deepEqual(r.analysis.features[0],{anchor:[1,0,0],length:4})
})
test('face includes the connected patch, accounts for section cuts and reports extensions', () => {
  const a = pick('face',[3,1,0]), b = pick('surface',[1,3,2])
  const {analysis} = check(a,b)
  assert.equal(analysis.toA.extended,false)
  assert.equal(analysis.features[0].area,16)
  const r = check(a,b,{normal:[1,0,1],constant:-2})
  assert.equal(r.analysis.features[0].area,8)
  assert.equal(r.analysis.toA.extended,true)
  assert.equal(distance(r.analysis.toA.ends),2)
  assert.ok(distance(r.ends)>2)
})
test('a surface point and vertex each use their picked triangle plane', () => {
  const a = pick('vertex',[0,0,0]), b = pick('surface',[0.5,0.25,3])
  a.triangle = [[0,0,0],[1,0,0],[0,1,0]]
  b.normal = [0,1,0]
  const {analysis} = check(a,b)
  assert.equal(distance(analysis.toA.ends),3)
  assert.equal(analysis.toA.extended,false)
  assert.equal(distance(analysis.toB.ends),0.25)
  b.point = [2,2,3]
  assert.equal(check(a,b).analysis.toA.extended,true)
})
test('part uses only in-facet perpendicular feet and resolves a tree anchor on retained skin', () => {
  const a = pick('part',[2,2,1],plate,-1)
  const {analysis} = check(a,pick('part',[1,1,2],plate.map((n,i) => i%3===2 ? 2 : n)))
  assert.deepEqual(analysis.features[0].anchor,[2,2,0])
  assert.equal(distance(analysis.toA.ends),2)
  assert.equal(distance(analysis.toB.ends),2)
  const miss = check(a,pick('surface',[5,5,1])).analysis.toA
  assert.equal(miss.ends,undefined)
  assert.match(miss.explanation!,/No perpendicular/)
})
test('midpoint uses retained segment and line to plane angle uses the plane itself', () => {
  const a = pick('midpoint',[3,0.1,0]), b = pick('face',[2,1,0])
  const r = check(a,b,{normal:[1,0,0],constant:-1})
  assert.deepEqual(r.analysis.features[0],{anchor:[2.5,0,0],length:3})
  assert.equal(r.angle,0)
  const vertical = new Float32Array([0,0,0, 0,0,1, 0,1,0])
  assert.equal(check(pick('edge',[0,0,0.5],vertical),b).angle,90)
})
test('common normal spans skew lines, flags extensions and handles parallel edges', () => {
  const a = pick('edge',[2,0,0])
  const b = pick('edge',[1,0.5,3],new Float32Array([1,-1,3, 1,1,3, 2,1,3]))
  assert.deepEqual(check(a,b).analysis.common?.ends,[[1,0,0],[1,0,3]])
  const c = pick('edge',[2,4,0],plate,1)
  assert.equal(distance(check(a,c).analysis.common?.ends),4)
  const shifted = b.positions!.map((x,i) => i%3 ? x : x+5)
  assert.equal(check(a,pick('edge',[6,0.5,3],shifted)).analysis.common?.extended,true)
})
test('sample gear holes give 32 mm diameters, 130 mm spacing and a rim plane', () => {
  const { positions } = sample()[0]
  const a = pick('circle',[0.082,-0.011,0],positions)
  const b = pick('circle',[-0.082,-0.011,0],positions)
  const r = check(a,b)
  assert.ok(Math.abs(distance(r.ends) - 0.13) < 1e-7)
  for (const f of r.analysis.features) {
    assert.ok(Math.abs(f.radius! - 0.016)<1e-7)
    assert.ok(f.residual! < 1e-7)
  }
  assert.equal(distance(r.analysis.toB.ends),0)
  assert.throws(() => preview(a,{normal:[1,0,0],constant:-0.065}),/splits/)
  assert.throws(() => preview(pick('circle',[0.099,-0.011,0],positions)),/tolerance/)
  assert.throws(() => preview(pick('circle',[1,1,0])),/eight/)
})
