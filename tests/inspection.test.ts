import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, BufferGeometry, Float32BufferAttribute, Mesh, OrthographicCamera, Raycaster, Vector3 } from 'three'
import { sectionPlane, anchorAt, reading } from '../src/sdk/inspection'
import { structure, type Part } from '../src/sdk/document'
import { rasterize } from '../src/sdk/software'

const geometry = new BufferGeometry()
geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 0.1, 0, 0, 0, 0.06, 0], 3))
const triangle = new Mesh(geometry)
triangle.position.set(1, 2, 3)
triangle.updateMatrixWorld()
const box = new Box3().setFromObject(triangle)
function hitAt(x: number, y: number) {
  const ray = new Raycaster(new Vector3(1 + x, 2 + y, 4), new Vector3(0, 0, -1))
  return ray.intersectObject<Mesh>(triangle)[0]
}

test('surface distance includes depth and remains invariant under camera rotation', () => {
  const a = anchorAt(hitAt(0.01, 0.01), 'surface')!
  const b = anchorAt(hitAt(0.04, 0.01), 'surface')!
  b.position.z += 0.04
  const camera = new OrthographicCamera()
  const first = reading([a, b], camera)
  camera.rotateY(0.5)
  camera.updateMatrixWorld()
  const second = reading([a, b], camera)
  assert.ok(Math.abs(first.mm! - 50) < 1e-8)
  assert.equal(first.mm, second.mm)
  assert.deepEqual(first.provenance, { source: 'mesh', accuracy: 'approximate', toleranceMetres: null })
  assert.equal(first.provenance, second.provenance)
  assert.notDeepEqual(first.markers, second.markers)
})

test('snap uses world-space vertices of the hit triangle and excludes clipped corners', () => {
  const a = anchorAt(hitAt(0.01, 0.01), 'vertex')!
  const b = anchorAt(hitAt(0.08, 0.005), 'vertex')!
  assert.ok(Math.abs(a.position.distanceTo(b.position) * 1000 - 100) < 1e-5)
  const cut = sectionPlane(box, {axis:'x', fraction:0.7, flipped:false})
  assert.equal(anchorAt(hitAt(0.08, 0.005), 'surface', cut), undefined)
  const edge = anchorAt(hitAt(0.065, 0.005), 'vertex', cut)!
  assert.equal(edge.position.x, 1)
  cut.negate()
  assert.ok(anchorAt(hitAt(0.08, 0.005), 'surface', cut))
})

test('the viewer section probes snap to the retained corner only after Flip', () => {
  for (const [axis, x, y, corner] of [
    ['x', 70, 10, [100, 0]], // Original 1280 × 800 probe, independent of the tray.
    ['x', 88, 4, [100, 0]],
    ['y', 8, 48, [0, 60]],
  ] as const) {
    const hit = hitAt(x / 1000, y / 1000)
    assert.ok(hit, `(${x}, ${y}) must hit the triangle`)
    const cut = {axis, fraction: 0.5, flipped: false}
    assert.equal(anchorAt(hit, 'vertex', sectionPlane(box, cut)), undefined)
    const flipped = sectionPlane(box, {...cut, flipped: true})
    const snap = anchorAt(hit, 'vertex', flipped)
    assert.ok(snap)
    const expected = new Vector3(corner[0] / 1000, corner[1] / 1000, 0).add(triangle.position)
    assert.ok(snap.position.distanceTo(expected) < 1e-8)
  }
})

test('CPU cut interpolates distances for fragments within one triangle', () => {
  const image = {width: 4, height: 4, data: new Uint8ClampedArray(64)} as ImageData
  const depth = new Float32Array(16).fill(Infinity)
  rasterize(image, depth, new Vector3(), new Vector3(4, 0, 0), new Vector3(0, 4, 0), 80, -1, 1, -1)
  assert.equal(image.data[4 * 5 + 3], 0)
  assert.equal(image.data[4 * 7 + 3], 255)
})

test('duplicate branch names and filtered subtrees preserve part identity and fold state', () => {
  const parts: Part[] = ['a','b'].map((id) => ({
    id, name: 'Plate', shade: 0, lift: 0, positions: new Float32Array(),
    groups: [{id, name:'Case'}, {id:id + '1', name:'Inner'}],
  }))
  const folded = new Set(['a'])
  const visible = structure(parts, '', folded)
  assert.deepEqual(visible.rows.flatMap(r => 'part' in r ? [r.part.id] : []), ['b'])
  const matches = structure(parts, 'inner', folded)
  assert.equal(matches.count, 2)
  assert.deepEqual(matches.rows.flatMap(r => 'part' in r ? [r.part.id] : []), ['a','b'])
  assert.deepEqual([...folded], ['a'])
})
