import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MaterialAssignments } from '../src/lib/materials'
import { PhysicalModel } from '../src/lib/physics'
import { archive } from '../src/lib/project/archive'
import { packProject, unpackProject, restoreProject, type ProjectState } from '../src/lib/project'
import { DocumentSession } from '../src/sdk/session'
import { isProject, projectBase, projectExtension } from '../src/lib/project/filename'
import { writeToLocation } from '../src/viewer/destination'

const source = Uint8Array.from(readFileSync('public/step/spacing.step'))
const state: ProjectState = {
  sourceName: 'Réducteur.STP', scale: 1, occurrenceIds: ['left/a', 'right/a'], hidden: ['right/a'],
  assignments: [['left/a', { name: 'Steel', densityKgM3: 7850 }], ['right/a', { name: 'Unspecified' }]],
  gravityMps2: [1, 0, -9.8],
}
const parts = state.occurrenceIds.map(id => ({ id, name: 'Pin', lift:0, shade:0, positions:new Float32Array(9) }))

test('one project preserves exact source bytes and independent repeated placements', async () => {
  const bytes = await packProject(state, source).arrayBuffer()
  const project = unpackProject(bytes)
  assert.equal(project.cad, true)
  assert.deepEqual(project.source, source)
  assert.equal(project.state.sourceName, state.sourceName)
  const physics = new PhysicalModel(state.occurrenceIds)
  const initialHidden = restoreProject(project.state, parts, physics)
  const session = new DocumentSession({ parts, initialHidden, name:'test.km', sample:false })
  const { assignments, gravityMps2 } = physics.snapshot()
  assert.deepEqual(gravityMps2, state.gravityMps2)
  assert.equal(assignments.get('left/a')?.densityKgM3, 7850)
  assert.equal(assignments.get('right/a')?.name, 'Unspecified')
  assert.equal(assignments.get('right/a')?.densityKgM3, undefined)
  assert.deepEqual(session.current.hidden, initialHidden)
  assert.equal(session.current.position, 0)
  session.edit(session.current, {type:'visibility', hidden:new Set()})
  session.edit(session.current, {type:'undo'})
  assert.deepEqual(session.current.hidden, initialHidden)
  assert.deepEqual(await packProject(project.state, source).arrayBuffer(), bytes)
})

test('STL scale and GLB survive binary round trips', async () => {
  const binary = new Uint8Array([0,255,0,13,10,254])
  for (const sourceName of ['model.stl', 'model.glb']) {
    const scale = sourceName.endsWith('stl') ? 0.0254 : 1
    const project = unpackProject(await packProject({ ...state, sourceName, scale, assignments:[] }, binary).arrayBuffer())
    assert.equal(project.cad, false)
    assert.deepEqual(project.source, binary)
    assert.equal(project.state.scale, scale)
  }
})

test('mismatched placement order or count cannot modify the candidate', () => {
  const model = new PhysicalModel(state.occurrenceIds)
  for (const other of [[...parts].reverse(), parts.slice(1)]) {
    assert.throws(() => restoreProject(state, other, model), /occurrences changed/)
    assert.equal(model.snapshot().revision, 0)
  }
})

test('reject malformed archives, invalid material inputs, unknown versions and nonlocal names', async () => {
  const bytes = await packProject(state, source).arrayBuffer()
  for (const offset of [0,8,18,34,64,bytes.byteLength-300,bytes.byteLength-33,bytes.byteLength-1]) {
    const damaged = bytes.slice(0)
    new Uint8Array(damaged)[offset] ^= 1
    assert.throws(() => unpackProject(damaged))
  }
  assert.throws(() => unpackProject(bytes.slice(0,-1)))
  assert.throws(() => unpackProject(new ArrayBuffer(0)))
  for (const change of [{ version:2 }, { scale:-1 }, { sourceName:'../part.stp' }, { sourceName:'part.exe' },
    { occurrenceIds:['x','x'] }, { hidden:['x'] }, { assignments:[state.assignments[0],state.assignments[0]] },
    { assignments:[['x',{name:'A'}]] }, { assignments:[['left/a',{name:'A',densityKgM3:-1}]] },
    { gravityMps2:[0,null,0] }, { gravityMps2:[1] }]) {
    const json = JSON.stringify({ ...state, format:'KerfMesh', version:1, ...change })
    const input = await archive(new TextEncoder().encode(json), 'source.stp', source).arrayBuffer()
    assert.throws(() => unpackProject(input))
  }
})

test('the standalone materials library validates the entire batch before applying it', () => {
  const materials = new MaterialAssignments(['p'])
  materials.apply(new Map([['p', {name:'Steel'}]]))
  assert.throws(() => materials.apply(new Map([['p', {name:'B'}], ['q', {name:'X'}]])))
  assert.equal(materials.snapshot().get('p')?.name, 'Steel')
})

test('destination handles are opened only after selection and failed writes are aborted', async () => {
  const file = new File([source], 'pin.km')
  const log: string[] = []
  const destination = (name: string, fail = false) => async () => ({
    name, async createWritable() {
      log.push('open')
      return {
        async write(value: File) { assert.equal(value, file); if (fail) throw Error('Full'); log.push('write') },
        async abort() { log.push('abort') }, async close() { log.push('close') },
      }
    },
  } as unknown as FileSystemFileHandle)
  await assert.rejects(writeToLocation(file, async () => { throw new DOMException('Cancel', 'AbortError') }), /Cancel/)
  await assert.rejects(writeToLocation(file, destination('pin.step')))
  assert.deepEqual(log, [])
  await assert.rejects(writeToLocation(file, destination(file.name,true)), /Full/)
  await writeToLocation(file, destination(file.name))
  assert.deepEqual(log, ['open','abort','open','write','close'])
})


test('save as normalizes both project suffixes without dropping dots in the base', () => {
  for (const name of ['gear.01', 'gear.01.KM', 'gear.01.kerfmesh', ' gear.01.km.KM '])
    assert.equal(projectBase(name) + projectExtension, 'gear.01.km')
})

test('route v1 projects by suffix or bounded header, leaving validation to the codec', async () => {
  const packed = packProject(state, source)
  for (const name of ['model.km', 'model.KERFMESH', 'model.km.zip', 'unnamed', 'model.bin', 'model.step'])
    assert.ok(await isProject(new File([packed], name)))
  for (const name of ['model.step', 'folder.zip', 'report.json', 'model.stl'])
    assert.equal(await isProject(new File([source], name)), false)
  const truncated = new File([packed.slice(0, 42)], 'unknown.zip')
  assert.ok(await isProject(truncated))
  const bytes = await truncated.arrayBuffer()
  assert.throws(() => unpackProject(bytes))
  assert.equal(await isProject(new File([packed.slice(0,41)], 'unknown.zip')), false)
})
