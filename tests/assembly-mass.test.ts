import test from 'node:test'
import assert from 'node:assert/strict'
import { assemblyMass, readMassStudy, type MassStudy, type Occurrence } from '../src/sdk/assembly-mass'
import { BRepSession, type BRepModel } from '../src/sdk/kernel'

function part(partId: string, x: number, volumeM3 = 1): Occurrence {
  return { partId, source: 'brep', kernel: 'fixture', path: 'Frame / Plate', generation: 1,
    shapeRevision: 1, surfaceAreaM2: 6, solid: { volumeM3, centerM: [x, -2, 3] } }
}
const study: MassStudy = { scope: 'all', omittedParts: 0, occurrences: [part('a',0), part('b',10,2)] }
const materials = new Map([['a', { name: 'A', densityKgM3: 3000 }], ['b', { name: 'B', densityKgM3: 1000 }]])

test('mass weights repeated occurrences by density and volume, independently of path and order', () => {
  for (const occurrences of [study.occurrences, [...study.occurrences].reverse()]) {
    const result = assemblyMass({ ...study, occurrences }, materials)
    assert.equal(result.massKg, 5000)
    assert.equal(result.volumeM3, 3)
    assert.deepEqual(result.centerM, [4,-2,3])
    assert.equal(result.parts.find(p => p.partId === 'b')?.massKg, 2000)
  }
})

test('missing, invalid or unrepresentable densities block mass without losing verified volumes', () => {
  for (const densityKgM3 of [undefined, 0, -3, NaN, Infinity, Number.MAX_VALUE]) {
    const input = new Map([['a',materials.get('a')!], ['b',{ name: '', densityKgM3 }]])
    const result = assemblyMass(study, input)
    assert.equal(result.missingDensities, 1)
    assert.equal(result.volumeM3, 3)
    assert.equal(result.massKg, null)
    assert.equal(result.centerM, null)
  }
})

test('empty, incomplete or invalid studies never silently publish partial results', () => {
  for (const delta of [{ occurrences: [] }, { omittedParts: 1 },
    { occurrences: [part('a',1), { ...part('b',10), solid: null }] },
    { occurrences: [part('a', Infinity), part('b',0)] }]) {
    const result = assemblyMass({ ...study, ...delta }, materials)
    assert.equal(result.volumeM3, null)
    assert.equal(result.centerM, null)
    assert.equal(result.massKg, null)
  }
  const visible = assemblyMass({ ...study, scope: 'visible', omittedParts: 1,
    occurrences: [study.occurrences[0]], previewWarning: 'Incomplete' }, materials)
  assert.equal(visible.massKg, 3000)
  assert.equal(visible.previewWarning, 'Incomplete')
  assert.equal(visible.omittedParts, 1)
})

test('duplicate IDs, inconsistent generations and overflow cannot generate a plausible total', () => {
  const a = part('a',1)
  for (const b of [a, { ...part('b',1), generation: 2 }, { ...part('b',1), shapeRevision: 3 }])
    assert.throws(() => assemblyMass({ ...study, occurrences: [a,b] }, materials), /Duplicate/)
  const huge = { name: '', densityKgM3: 1e308 }
  const result = assemblyMass({ ...study, occurrences: [a,part('b',2)] }, new Map([['a',huge],['b',huge]]))
  assert.equal(result.massKg, null)
  assert.equal(result.centerM, null)
})

async function fixture() {
  const calls: string[] = []
  const model: BRepModel = {
    shapeRevision: 1,
    parts: ['a','b'].map(id => ({ id, name: 'Plate', groups: [{ id, name: 'Frame' }],
      positions: new Float32Array(9), lift: 0, shade: 0, triangleFaces: new Uint32Array(1), faceIds: ['f'] })),
    async properties(id) { calls.push(id); return part(id, 1) },
    async minimum() { throw Error('Unexpected distance query') },
    dispose() {},
  }
  const session = new BRepSession({ name: 'fixture', formats: ['step'], async open() { return model } })
  await session.open('step', new ArrayBuffer(1))
  return { session, calls }
}

test('visible scope queries only included occurrences, preserving paths and identities', async () => {
  const { session, calls } = await fixture()
  const visible = await readMassStudy(session, 'visible', new Set(['a']), new AbortController().signal)
  assert.deepEqual(calls, ['b'])
  assert.equal(visible.occurrences[0].path, 'Frame / Plate')
  assert.equal(visible.occurrences[0].partId, 'b')
  session.dispose()
})

test('cancellation and model disposal stop further native requests', async () => {
  for (const dispose of [false,true]) {
    const { session, calls } = await fixture()
    const job = new AbortController()
    const pending = readMassStudy(session, 'all', new Set(), job.signal, done => {
      if (done === 1) dispose ? session.dispose() : job.abort()
    })
    await assert.rejects(pending, /abort|stale/i)
    assert.deepEqual(calls, ['a'])
    session.dispose()
  }
})

test('physical inputs belong to one active model, even when the next model reuses IDs', async () => {
  const { session } = await fixture()
  const physics = session.physics
  physics.apply(0, materials, [0, 0, -1])
  await assert.rejects(session.open('step', new ArrayBuffer(0)))
  assert.equal(session.physics, physics)
  const study = await readMassStudy(session, 'all', new Set(), new AbortController().signal)
  const { assignments, gravityMps2 } = physics.snapshot()
  const report = assemblyMass(study, assignments, gravityMps2)
  assert.equal(report.weightN, 4000)
  assert.equal(report.inertiaKgM2, null)
  await session.open('step', new ArrayBuffer(1))
  assert.notEqual(session.physics, physics)
  assert.equal(session.physics.snapshot().assignments.size, 0)
  session.dispose()
  assert.throws(() => session.physics)
})
