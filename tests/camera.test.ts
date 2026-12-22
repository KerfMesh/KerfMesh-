import test from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import { cubeFaces, direction } from '../src/sdk/camera'
import { rasterize } from '../src/sdk/software'
import { importers } from '../src/sdk/importers'

test('camera presets use opposite unit vectors and a Y-up cube', () => {
  for (const [a,b] of [['front','back'], ['left','right'], ['top','bottom']] as const) {
    assert.equal(direction(a).length(), 1)
    assert.equal(direction(a).add(direction(b)).length(), 0)
  }
  const rotation = new Quaternion().setFromAxisAngle(direction('top'), Math.PI / 2)
  assert.deepEqual(cubeFaces(rotation).map(f => f.name), ['right'])
  assert.deepEqual(cubeFaces(new Quaternion()).map(f => f.name), ['front'])
  const iso = new Quaternion().setFromUnitVectors(direction('front'), direction('iso'))
  assert.deepEqual(cubeFaces(iso).map(f => f.name), ['front', 'right', 'top'])
})

test('software depth test keeps the nearest face with either winding and clips offscreen pixels', () => {
  const image = {width: 4, height: 4, data: new Uint8ClampedArray(64)} as ImageData
  const depth = new Float32Array(16).fill(Infinity)
  const a = new Vector3(-1, -1, 0), b = new Vector3(4, 0, 0), c = new Vector3(0, 4, 0)
  rasterize(image, depth, a, b, c, 80)
  for (const v of [a,b,c]) v.z = -0.2
  rasterize(image, depth, a, c, b, 150)
  for (const v of [a,b,c]) v.z = 0.3
  rasterize(image, depth, a, c, b, 100)
  assert.deepEqual([...image.data.slice(20,24)], [150,150,150,255])
  assert.equal(image.data[63], 0)
})

test('invalid headers are rejected before geometry parsing', async () => {
  const bytes = new ArrayBuffer(84)
  new DataView(bytes).setUint32(80, 5, true)
  await assert.rejects(importers.stl(bytes, 'short.stl', 1), /Invalid STL/)
  await assert.rejects(importers.glb(new ArrayBuffer(12), 'short.glb', 1), /GLB 2/)
})

test('axis labels project world directions in screen coordinates, including edge-on cube faces', () => {
  const front = cubeFaces(new Quaternion())[0].axes!
  assert.deepEqual(front.map(([x,y]) => [x || 0, y || 0]), [[1,0],[0,-1],[0,0]])
  const [right] = cubeFaces(new Quaternion().setFromAxisAngle(direction('top'), Math.PI / 2))
  assert.equal(right.name, 'right')
  assert.ok(Math.abs(right.axes![0][0]) < 1e-12)
  assert.ok(Math.abs(right.axes![2][0] + 1) < 1e-12)
})
