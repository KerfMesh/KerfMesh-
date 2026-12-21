import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { closest } from '../src/sdk/geometry/closest'
import { evaluate, outline, type Pick } from '../src/sdk/geometry/features'

const square = new Float32Array([
  0,0,0, 1,0,0, 1,1,0,
  0,0,0, 1,1,0, 0,1,0,
  2,0,0, 3,0,0, 3,1,0,
])
function target(kind: Pick['kind'], point: Pick['point'], positions = square, index = 0): Pick {
  return { kind, point, positions, index }
}
function measure(a: Pick,b: Pick) {
  const result = evaluate({a,b})
  if ('error' in result) throw Error(result.error)
  const [p,q] = result.ends.map(x => new Vector3(...x))
  return { distance: p.distanceTo(q), angle: result.angle }
}
test('edge picks ignore the diagonal, exclude disconnected islands and find finite boundary gaps', () => {
  const a = target('edge',[0.6,0.45,0])
  const b = target('edge',[0.1,0.6,0],square,1)
  assert.deepEqual(outline(a),[[1,0,0],[1,1,0]])
  assert.deepEqual(measure(a,b), {distance:1,angle:0})
  const bottom = target('edge',[0.6,0.05,0])
  assert.deepEqual(measure(a,bottom), {distance:0,angle:90})
  assert.equal(measure(bottom,target('vertex',[4,4,0])).distance,5)
})
test('face is the connected coplanar patch with a finite extent', () => {
  const a = target('face',[0.65,0.3,0])
  assert.equal(outline(a).length,8)
  assert.equal(measure(a,target('surface',[0.1,0.7,0.25])).distance,0.25)
  assert.equal(measure(a,target('vertex',[2,0,0])).distance,1)
  const raised = square.map((x,i) => i%3===2 ? 0.125 : x)
  assert.deepEqual(measure(a,target('face',[0.3,0.2,0.125],raised)), {distance:0.125, angle:0})
  assert.equal(measure(a,target('edge',[0.3,0.01,0.125],raised)).distance,0.125)
})
test('part minimum can be away from the initial triangles, including after a section cut', () => {
  const part = target('part',[0,0,0])
  const b = target('part',[0,0,0],new Float32Array([2,0,0.5,3,0,0.5,3,1,0.5]))
  assert.equal(measure(part,b).distance,0.5)
  const r = evaluate({a:part,b:target('vertex',[0,0,0]),cut:{normal:[1,0,0],constant:-0.75}})
  assert.ok('ends' in r)
  assert.equal(r.ends[0][0],0.75)
})
test('skew segments use interior points, and a segment piercing a triangle has zero distance', () => {
  const v = (x:number,y:number,z:number) => new Vector3(x,y,z)
  const a = [v(0,0,-1),v(0,0,1)]
  assert.equal(closest([a],[[v(-2,1,0),v(2,1,0)]]).squared,1)
  assert.equal(closest([a],[[v(-2,-1,0),v(2,-1,0),v(0,2,0)]]).squared,0)
})
test('bounding box traversal matches exhaustive triangle pair search', () => {
  const triangles = (offset:number) => Array.from({length:25},(_,i) =>
    [0,1,2].map(k => new Vector3(Math.sin(i+k), Math.cos(i-k), offset + Math.cos(i*k))))
  const a = triangles(0), b = triangles(3)
  const expected = Math.min(...a.flatMap(x => b.map(y => closest([x],[y]).squared)))
  assert.equal(closest(a,b).squared,expected)
})
