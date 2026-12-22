import { ExternalGearPair } from '../examples/gear-pair'
import test from 'node:test'
import assert from 'node:assert/strict'
import { PhysicalModel, assemblyMass, bodyProperties, momentAboutAxis, type Occurrence } from '../src/sdk/engineering'

const unit = { xx: 4, yy: 5, zz: 6, xy: -1, xz: 0, yz: 0 }
const solid = { centerM: [0,0,0] as [number, number, number], volumeM3: 2, inertiaM5: unit }
const material = { name: 'A', densityKgM3: 3 }

test('input edits are atomic, isolated, clearable and protected against stale writers', () => {
  const model = new PhysicalModel(['a','b'])
  const gravity: [number,number,number] = [3,4,0]
  const source = { ...material }
  model.apply(0, new Map([['a',source]]), gravity)
  gravity[0] = 7
  source.name = 'Changed'
  const draft = model.snapshot()
  draft.assignments.clear()
  assert.throws(() => model.apply(0, draft.assignments), /changed/)
  assert.throws(() => model.apply(1, new Map([['a',source],['bad',material]])), /Unknown/)
  assert.throws(() => model.apply(1, new Map([['a',{name:'',densityKgM3:0}]])), /density/)
  assert.throws(() => model.apply(1, new Map(), [0,NaN,0]), /gravity/)
  assert.deepEqual(model.snapshot(), { revision: 1, assignments: new Map([['a',material]]), gravityMps2: [3,4,0] })
  model.apply(1, new Map([['a',{ name:' ' }]]))
  assert.equal(model.snapshot().assignments.size, 0)
})

test('force uses vector gravity, inertia and mass are invariant in zero gravity', () => {
  const loaded = bodyProperties(solid, material, [3,4,0])
  assert.equal(loaded.weightN, 30)
  assert.deepEqual(loaded.gravityForceN, [18,24,0])
  const free = bodyProperties(solid, material, [0,0,0])
  assert.equal(free.weightN, 0)
  assert.equal(free.massKg, 6)
  assert.deepEqual(free.inertiaKgM2, loaded.inertiaKgM2)
  assert.deepEqual(loaded.inertiaKgM2, { xx:12, yy:15, zz:18, xy:-3, xz:0, yz:0 })
  assert.equal(bodyProperties(null, material).weightN, null)
  assert.equal(bodyProperties(solid).inertiaKgM2, null)
  assert.equal(bodyProperties({ ...solid, inertiaM5: { ...unit, zz: 30 } }, material).inertiaKgM2, null)
  assert.equal(bodyProperties({ ...solid, inertiaM5: { ...unit, xy: 10 } }, material).inertiaKgM2, null)
})

test('moments about any shaft include the offset and signed cross terms', () => {
  const body = { centerM: solid.centerM, massKg: 2, inertiaKgM2: unit }
  assert.equal(momentAboutAxis(body, [3,4,0], [0,0,-5]), 56)
  assert.ok(Math.abs(momentAboutAxis(body,[0,0,0],[2,2,0]) - 3.5) < 1e-12)
  assert.throws(() => momentAboutAxis(body,[0,0,0],[0,0,0]))
})

test('translated copies shift all six tensor entries and missing data blocks only dependent results', () => {
  function part(id: string, sign: number): Occurrence {
    return { partId:id, kernel:'test', source:'brep', generation:1, path:'Frame / Pin', shapeRevision:1,
      surfaceAreaM2:10, solid: { ...solid, centerM:[sign,2*sign,3*sign] } }
  }
  const study = { scope:'all' as const, omittedParts:0, occurrences:[part('a',1),part('b',-1)] }
  const inputs = new Map([['a',material],['b',material]])
  const full = assemblyMass(study, inputs)
  assert.deepEqual(full.centerM, [0,0,0])
  assert.deepEqual(full.inertiaKgM2, { xx:180, yy:150, zz:96, xy:-30, xz:-36, yz:-72 })
  assert.equal(assemblyMass({ ...study, omittedParts:1 }, inputs).inertiaKgM2, null)
  inputs.delete('a')
  const incomplete = assemblyMass(study, inputs)
  assert.equal(incomplete.inertiaKgM2, null)
  assert.equal(incomplete.weightN, null)
  assert.equal(incomplete.volumeM3, 4)
})

test('a third-party gear study can consume shaft inertia without any viewer runtime', () => {
  const gear = (x: number, teeth: number, zz: number) => {
    const centerM: [number,number,number] = [x,0,0]
    const body = { centerM, massKg: 1, inertiaKgM2: { xx:zz/2, yy:zz/2, zz, xy:0, xz:0, yz:0 } }
    return { body, teeth, shaftPointM: centerM }
  }
  const a = gear(0, 20, 0.001), b = gear(0.3, 40, 0.004)
  const pair = new ExternalGearPair(a, b, [0,0,1])
  assert.deepEqual(pair.follow(Math.PI / 2, 12), { deltaRad: -Math.PI / 4, speedRadS: -6 })
  assert.equal(pair.inputInertiaKgM2, 0.002)
  assert.throws(() => new ExternalGearPair(a, { ...b, teeth: 0 }, [0,0,1]))
})
