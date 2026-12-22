import test from 'node:test'
import assert from 'node:assert/strict'
import { uniformMass, BRepSession, type BRepKernel, type BRepModel, type KernelDistance } from '../src/sdk/kernel'

// Independent adapter fixture. Two translated occurrences share local face names.
function plane(id: string, z: number) {
  return {
    id, name: 'Plate', shade: 1, lift: 0,
    positions: new Float32Array([0,0,z, 1,0,z, 1,1,z, 0,0,z, 1,1,z, 0,1,z]),
    faceIds: ['top'], triangleFaces: new Uint32Array([0,0]),
  }
}

function fixture() {
  const parts = [plane('lower', 0), plane('upper', 0.025)]
  const model: BRepModel & { releases: number } = {
    parts, shapeRevision: 7, releases: 0,
    async minimum(a, b) {
      const z = (id: string) => id === 'upper' ? 0.025 : 0
      const start = z(a.partId), end = z(b.partId)
      return { status: 'ok', metres: Math.abs(start-end), toleranceMetres: 1e-8,
        witnesses: [[0,0,start], [0,0,end]] }
    },
    dispose() { this.releases++ },
  }
  return { model, parts }
}

function session(open: BRepKernel['open']) {
  return new BRepSession({ name: 'Plane fixture', formats: ['step'], open })
}

const bytes = () => new ArrayBuffer(1)

test('triangle mapping preserves instance identity, SI distance, tolerance and witness order', async () => {
  const { model } = fixture()
  const cad = session(async () => model)
  await cad.open('step', bytes())
  const a = cad.face('upper', 1)!, b = cad.face('lower', 0)!
  assert.deepEqual(a, { partId: 'upper', faceId: 'top', generation: 1, shapeRevision: 7 })
  assert.deepEqual(a, cad.face('upper', 0))
  assert.equal(cad.parts[0].positions, model.parts[0].positions)
  for (const i of [-1, 0.5, 2, NaN]) assert.equal(cad.face('upper', i), undefined)
  assert.equal(cad.face('missing', 0), undefined)
  assert.deepEqual(await cad.minimum(a, b), {
    status: 'ok', metres: 0.025, toleranceMetres: 1e-8, witnesses: [[0,0,0.025],[0,0,0]],
    provenance: { source: 'brep', accuracy: 'kernel', kernel: 'Plane fixture', toleranceMetres: 1e-8 },
  })
  cad.dispose()
  cad.dispose()
  assert.equal(model.releases, 1)
  assert.equal(cad.parts.length, 0)
  await assert.rejects(cad.open('step', bytes()), /closed/)
})

test('preflight rejects unsupported formats, empty files and cancelled imports before initialization', async () => {
  let calls = 0
  const cad = session(async () => { calls++; return fixture().model })
  await assert.rejects(cad.open('iges', bytes()), /Unsupported/)
  await assert.rejects(cad.open('step', new ArrayBuffer(0)), /Empty/)
  await assert.rejects(cad.open('step', bytes(), AbortSignal.abort()), { name: 'AbortError' })
  assert.equal(calls, 0)
})

test('invalid mappings release only the failed candidate and preserve the previous faces', async () => {
  const valid = fixture()
  let next = valid
  const cad = session(async () => next.model)
  await cad.open('step', bytes())
  const original = cad.face('lower', 0)!
  for (const invalid of [
    { id: 'upper' }, { triangleFaces: new Uint32Array([0]) },
    { positions: new Float32Array(18).fill(NaN) }, { normals: new Float32Array(3) },
    { triangleFaces: new Uint32Array([0,1]) }, { faceIds: ['top','top'] }, { faceIds: [''] },
  ]) {
    next = fixture()
    Object.assign(next.parts[0], invalid)
    await assert.rejects(cad.open('step', bytes()), /instance|mapping|face|tessellation|normal/)
    assert.equal(next.model.releases, 1)
  }
  assert.equal(valid.model.releases, 0)
  assert.equal((await cad.minimum(original, original)).status, 'ok')
  cad.dispose()
})

test('foreign or stale references are rejected even for reused IDs and revision numbers', async () => {
  const a = session(async () => fixture().model), b = session(async () => fixture().model)
  await Promise.all([a.open('step', bytes()), b.open('step', bytes())])
  const old = a.face('lower', 0)!
  await assert.rejects(a.minimum(old, b.face('lower', 0)!), /Foreign/)
  await assert.rejects(a.minimum(old, { ...old }), /Foreign/)
  await a.open('step', bytes())
  assert.equal(a.face('lower', 0)!.generation, 2)
  await assert.rejects(a.minimum(old, a.face('upper', 0)!), /stale/)
  a.dispose()
  b.dispose()
})

test('a superseded or closed import releases late arrivals even when the adapter ignores abort', async () => {
  for (const close of [true, false]) {
    let resolve!: (model: BRepModel) => void
    const late = new Promise<BRepModel>(done => { resolve = done })
    const old = fixture(), newest = fixture()
    let first = true
    const cad = session(async () => first ? late : newest.model)
    const pending = cad.open('step', bytes())
    first = false
    if (close) cad.dispose()
    else await cad.open('step', bytes())
    resolve(old.model)
    await assert.rejects(pending, { name: 'AbortError' })
    assert.equal(old.model.releases, 1)
    assert.equal(cad.parts[0], close ? undefined : newest.parts[0])
    cad.dispose()
  }
})

test('late distance results cannot escape cancellation, replacement or disposal', async () => {
  for (const action of ['cancel','replace','dispose']) {
    const { model } = fixture()
    let resolve!: (result: KernelDistance) => void
    let aborted = false
    model.minimum = (_a, _b, signal) => new Promise(done => {
      signal.addEventListener('abort', () => { aborted = true })
      resolve = done
    })
    const cad = session(async () => cad.parts.length ? fixture().model : model)
    await cad.open('step', bytes())
    const controller = new AbortController()
    const result = cad.minimum(cad.face('lower', 0)!, cad.face('upper', 1)!, controller.signal)
    if (action === 'cancel') controller.abort()
    else if (action === 'replace') await cad.open('step', bytes())
    else cad.dispose()
    assert.ok(aborted)
    resolve({ status: 'unavailable', reason: 'Late' })
    await assert.rejects(result, { name: 'AbortError' })
    cad.dispose()
    assert.equal(model.releases, 1)
  }
})

test('invalid values are refused and unavailable queries never fall back to a mesh estimate', async () => {
  const { model } = fixture()
  const cad = session(async () => model)
  await cad.open('step', bytes())
  const a = cad.face('lower', 0)!, b = cad.face('upper', 0)!
  for (const invalid of [{ metres: NaN }, { metres: -1 }, { metres: 25 }, { toleranceMetres: -1 }]) {
    model.minimum = async () => ({ status: 'ok', metres: 0.025, toleranceMetres: 1e-8,
      witnesses: [[0,0,0],[0,0,0.025]], ...invalid })
    await assert.rejects(cad.minimum(a,b), /distance|witnesses/)
  }
  model.minimum = async () => ({ status: 'unavailable', reason: 'Unsupported surface' })
  assert.deepEqual(await cad.minimum(a,b), { status: 'unavailable', reason: 'Unsupported surface' })
  cad.dispose()
})

test('properties require the current part and a matching live occurrence pick', async () => {
  const { model, parts } = fixture()
  model.properties = async (id, face) => {
    assert.equal(id, 'upper')
    return { surfaceAreaM2: 1, faceAreaM2: face ? 1 : undefined, solid: null }
  }
  const cad = session(async () => model)
  await cad.open('step', bytes())
  const upper = cad.face('upper', 0)!
  const result = await cad.properties(parts[1], upper)
  assert.equal(result.faceAreaM2, 1)
  assert.equal(result.solid, null)
  assert.equal(result.source, 'brep')
  assert.equal(result.kernel, 'Plane fixture')
  await assert.rejects(cad.properties(parts[0], upper), /stale/)
  await assert.rejects(cad.properties({ ...parts[1] }), /stale/)
  await assert.rejects(cad.properties(parts[1], { ...upper }), /stale/)
  await assert.rejects(cad.properties(parts[1], undefined, AbortSignal.abort()), { name: 'AbortError' })
  cad.dispose()
})

test('invalid CAD integrals and late property replies cannot reach the viewer', async () => {
  const { model, parts } = fixture()
  const cad = session(async () => model)
  await cad.open('step', bytes())
  await assert.rejects(cad.properties(parts[0]), /does not provide/)
  model.properties = async () => ({ surfaceAreaM2: NaN, solid: null })
  await assert.rejects(cad.properties(parts[0]), /area/)
  model.properties = async () => ({ surfaceAreaM2: 1, solid: { volumeM3: 1, centerM: [0, Infinity, 0] } })
  await assert.rejects(cad.properties(parts[0]), /solid/)
  model.properties = async () => ({ surfaceAreaM2: 1, solid: null })
  const pending = cad.properties(parts[0])
  cad.dispose()
  await assert.rejects(pending, { name: 'AbortError' })
})

test('uniform mass uses cubic metres and kg/m³ and requires a solid and a finite positive density', () => {
  const solid = { volumeM3: 0.001, centerM: [0, 0, 0] as [number, number, number] }
  assert.deepEqual(uniformMass(solid, 1000), { massKg: 1, densityKgM3: 1000 })
  assert.equal(uniformMass(null, 1000), null)
  for (const density of [0, -1, Infinity, NaN]) assert.equal(uniformMass(solid, density), null)
  assert.equal(uniformMass({ ...solid, volumeM3: Number.MAX_VALUE }, 1000), null)
})

test('adapter validation protects picked surface and paired measurements', async () => {
  const { model, parts } = fixture()
  const minimum = model.minimum
  const cad = session(async () => model)
  await cad.open('step', bytes())
  const a = cad.face('upper', 0)!, b = cad.face('lower', 0)!
  const surface = { kind: 'sphere' as const, centerM: [0,0,0] as [number, number, number], radiusM: 0 }
  model.minimum = async (...args) => ({ ...await minimum(...args), surfaces: [null, surface] })
  model.properties = async (_, faceId) => ({ surfaceAreaM2: 1, faceAreaM2: faceId ? 1 : undefined,
    solid: null, surface })
  await assert.rejects(cad.minimum(a,b), /Invalid analytic/)
  await assert.rejects(cad.properties(parts[1], a), /Invalid analytic/)
  await assert.rejects(cad.properties(parts[1]), /Unexpected face/)
  cad.dispose()
})
