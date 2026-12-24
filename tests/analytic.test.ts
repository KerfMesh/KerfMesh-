import assert from 'node:assert/strict'
import test from 'node:test'
import { compareSurfaces, type AnalyticSurface } from '../src/sdk/kernel'
import type { XYZ } from '../src/sdk/contracts'

const cylinder = (originM: XYZ, direction: XYZ): AnalyticSurface =>
  ({ kind: 'cylinder', originM, direction, radiusM: 0.005 })
const plane = (originM: XYZ, direction: XYZ): AnalyticSurface => ({ kind: 'plane', originM, direction })
const z: XYZ = [0,0,1], x: XYZ = [1,0,0]
const first = cylinder([0,0,0], z)
const cap = plane([0,0,0.02], z)

test('axes use the infinite centerlines even with opposing directions and different axial origins', () => {
  const b = cylinder([0.035, 0.012, 0.9], [0,0,-1])
  const pair = compareSurfaces(first,b)!
  assert.equal(pair.reference, 'axes')
  assert.equal(pair.angleRad, 0)
  assert.ok(Math.abs(pair.spacingM! - 0.037) < 1e-14)
  assert.deepEqual(compareSurfaces(b, first), pair)
  assert.equal(compareSurfaces(first, cylinder([0,0,12],z))!.spacingM, 0)
})

test('skew axes use the common normal and suppress ill-conditioned near-parallel spacing', () => {
  const skew = cylinder([5,4,1], x)
  assert.deepEqual(compareSurfaces(first, skew), { reference: 'axes', angleRad: Math.PI/2, spacingM: 4 })
  assert.equal(compareSurfaces(first, cylinder([0,0,1],x))!.spacingM, 0)
  const close = compareSurfaces(first, cylinder([2,4,0], [1e-10,0,1]))!
  assert.equal(close.spacingM, undefined)
  assert.ok(close.angleRad! > 0)
})

test('plane offset, unsigned plane angles and complementary axis-plane angles', () => {
  assert.equal(compareSurfaces(cap,plane([3,2,0],[0,0,-1]))!.spacingM, 0.02)
  const tilt: XYZ = [0.5,0,-Math.sqrt(3)/2]
  const planes = compareSurfaces(cap, plane([0,0,0], tilt))!
  assert.ok(Math.abs(planes.angleRad! - Math.PI/6) < 1e-12)
  assert.equal(planes.spacingM, undefined)
  const line = cylinder([0,0,0], tilt)
  assert.ok(Math.abs(compareSurfaces(line,cap)!.angleRad! - Math.PI/3) < 1e-12)
  assert.equal(compareSurfaces(first,cap)!.angleRad, Math.PI/2)
  assert.equal(compareSurfaces(cap,cylinder([4,3,0],x))!.spacingM, 0.02)
})

test('sphere references use centers, with no invented angular measurement', () => {
  const ball: AnalyticSurface = { kind: 'sphere', centerM: [3,4,0], radiusM: 1 }
  assert.deepEqual(compareSurfaces(ball, first), { reference: 'center-axis', spacingM: 5 })
  assert.deepEqual(compareSurfaces(cap, ball), { reference: 'center-plane', spacingM: 0.02 })
  assert.deepEqual(compareSurfaces(ball, {...ball, centerM: [3,4,6]}), { reference: 'centers', spacingM: 6 })
  assert.equal(compareSurfaces(null, ball), undefined)
})

test('reject invalid analytic geometry and nonfinite reference results', () => {
  for (const bad of [cylinder([0,0,0], [0,0,0]), plane([NaN,2,3], z), cylinder([1,1,1], [1,1,1]),
    { kind: 'sphere' as const, centerM: x, radiusM: -1 }])
    assert.throws(() => compareSurfaces(bad, cap), /Invalid analytic/)
  assert.throws(() => compareSurfaces(plane([1e308,0,0],x), plane([-1e308,0,0],x)), /spacing/)
})

test('oriented angles, bounded projection and explicit unknown measurement uncertainty',async()=>{
 const {directedAngle,projectSegment,revolvedDistance}=await import('../src/sdk/analytic')
 assert.equal(directedAngle([1,0,2],[0,1,1],[0,0,1]),Math.PI/2)
 assert.equal(directedAngle([0,1,0],[1,0,0],[0,0,1]),-Math.PI/2)
 assert.throws(()=>directedAngle([0,0,1],[1,0,0],[0,0,1]))
 const p=projectSegment([4,4,0],[0,0,0],[1,0,0],.1)
 assert.deepEqual(p.intervalM,[4.9,5.1])
 assert.equal(p.clamped,true)
 assert.equal(projectSegment([0,0,0],[1,0,0],[2,0,0]).intervalM,null)
 assert.equal(revolvedDistance([1,1,0],{kind:'cone',originM:[0,0,0],direction:[0,1,0],heightM:2,baseRadiusM:2}),0)
 assert.equal(revolvedDistance([0,0,0],{kind:'torus',originM:[0,0,0],direction:[0,1,0],majorRadiusM:3,minorRadiusM:1}),2)
})
