import test from 'node:test'
import assert from 'node:assert/strict'
import { tessellate } from '../public/step/meshing.js'

// Simulate OCCT returning a null triangulation or a zero-triangle face.
function preview(counts, retry = () => {}) {
  const faces = counts.map((_, i) => ({ i, Orientation: () => false }))
  const root = {}
  const native = new Map()
  class Handle { delete() {} }
  const oc = {
    TopAbs_Orientation: { TopAbs_REVERSED: true },
    TopLoc_Location: class extends Handle { Transformation() { return new Handle() } },
    BRepMesh_IncrementalMesh: class extends Handle {
      constructor(shape, deflection) {
        super()
        retry(shape.i, deflection)
      }
      IsDone() { return true }
    },
    BRepTools: { Clean() {} },
    BRep_Tool: {
      Triangulation({ i }) {
        return counts[i] === null ? null : {
          NbTriangles: () => counts[i], NbNodes: () => 3, delete() {},
          Triangle: () => ({ Value: x => x, delete() {} }),
          Node: n => ({ Transform() {}, X: () => n, Y: () => 0, Z: () => 0, delete() {} }),
        }
      },
    },
  }
  const parts = [{ id: 'A', indices: [0, 1, 2] }, { id: 'B', indices: [3] }]
  return { ...tessellate(oc, root, { faces, parts }, native), native }
}

test('unmeshed faces are retried without moving triangle picks to the wrong face', () => {
  const counts = [1, null, 2, 0]
  const { parts, native, previewWarning, omittedParts } = preview(counts, i => {
    if (i === 1) counts[i] = 1
  })
  assert.equal(previewWarning, 'Incomplete STEP · 1 of 4 faces missing · 1 part omitted')
  assert.equal(omittedParts, 1)
  assert.equal(parts.length, 1)
  assert.deepEqual([...parts[0].triangleFaces], [0, 1, 2, 2])
  assert.equal(native.size, 3)
  assert.equal(native.get('face-1').i, 1)
})

test('a remaining gap has no pickable triangles or invented geometry', () => {
  const { parts, native, previewWarning } = preview([1, null, 2, 1])
  assert.match(previewWarning, /1 of 4 faces missing/)
  assert.deepEqual(parts[0].faceIds, ['face-0', 'face-2'])
  assert.deepEqual([...parts[0].triangleFaces], [0, 1, 1])
  assert.equal(native.has('face-1'), false)
  assert.equal(parts[0].positions.length, 27)
  assert.equal(parts[1].faceIds[0], 'face-3')
})

test('over-budget retries precede buffer allocation and leave a visible warning', () => {
  const counts = [1, 999999, 1, 1]
  const { parts, previewWarning } = preview(counts, (i, deflection) => {
    if (i === undefined && deflection > 0.1) counts[1] = 2
  })
  assert.equal(previewWarning, 'Reduced display detail')
  assert.equal(parts[0].triangleFaces.length, 4)
})

test('an empty model and an unresolvable triangle budget have distinct errors', () => {
  assert.throws(() => preview([null, 0, 0, 0]), /No STEP faces/)
  assert.throws(() => preview([1, 1, 1, 1000000]), /1,000,000 display triangles/)
})
