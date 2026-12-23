import test from 'node:test'
import assert from 'node:assert/strict'
import { sample } from '../src/sdk/sample'
import { Assembly } from '../src/sdk/document'
import { importers } from '../src/sdk/importers'
const parts = sample()
test('sample geometry has unique IDs and finite triangles', () => {
  assert.equal(new Set(parts.map((p) => p.id)).size, 6)
  for (const p of parts) {
    assert.equal(p.positions.length % 9, 0)
    assert.ok(p.positions.every(Number.isFinite))
  }
})
test('visibility, undo, redo and branching', () => {
  const a = new Assembly(parts)
  a.apply('isolate', parts[0].id)
  assert.equal(a.hidden.size, 5)
  a.undo()
  assert.equal(a.hidden.size, 0)
  a.redo()
  assert.equal(a.hidden.size, 5)
  a.undo()
  a.apply('hide', parts[1].id)
  a.redo()
  assert.deepEqual([...a.hidden], [parts[1].id])
})
test('binary STL converts 100 mm to metres', async () => {
  const bytes = new ArrayBuffer(134),
    v = new DataView(bytes)
  v.setUint32(80, 1, true)
  v.setFloat32(108, 100, true)
  v.setFloat32(124, 60, true)
  const [part] = await importers.stl(bytes, 'fixture', 0.001)
  assert.ok(Math.abs(part.positions[3] - 0.1) < 1e-7)
})
test('malformed STL refused', async () => {
  await assert.rejects(importers.stl(new ArrayBuffer(0), 'broken', 1))
})
test('GLB bakes translation into positions and retains its assigned tint', async () => {
  const data = JSON.stringify({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'Gearbox', children: [1], translation: [2, 0, 0] }, { mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material:0 }] }],
    materials: [{name:'Ceramic',alphaMode:'BLEND',pbrMetallicRoughness:{baseColorFactor:[0,.5,1,.4],metallicFactor:.3,roughnessFactor:.7}}],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
    ],
    buffers: [{ byteLength: 36 }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
  })
  const n = Math.ceil(data.length / 4) * 4
  const bytes = new ArrayBuffer(64 + n)
  new Uint32Array(bytes, 0, 5).set([0x46546c67, 2, bytes.byteLength, n, 0x4e4f534a])
  new Uint8Array(bytes, 20, n).set(new TextEncoder().encode(data.padEnd(n)))
  new Uint32Array(bytes, 20 + n, 2).set([36, 0x004e4942])
  new Float32Array(bytes, 28 + n).set([0, 0, 0, 1, 0, 0, 0, 1, 0])
  const [part] = await importers.glb(bytes, 'fixture', 1)
  assert.equal(part.positions[3], 3)
  assert.deepEqual(part.appearance,{name:'Ceramic',color:0x00bcff,
    surface:{alphaMode:'BLEND',alpha:.4,cutoff:.5,metallic:.3,roughness:.7}})
  assert.deepEqual(part.groups, [{id:'g1', name:'Gearbox'}])
})
