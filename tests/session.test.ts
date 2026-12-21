import test from 'node:test'
import assert from 'node:assert/strict'
import { DocumentSession, type MeshDocument } from '../src/sdk/session'

function model(name = 'Drive'): MeshDocument {
  const parts = ['a', 'b', 'c'].map(id => ({
    name: id, id, positions: new Float32Array([0,0,0, 1,0,0, 0,1,0]), shade: 1, lift: 0,
  }))
  return { name, parts, sample: false }
}

function deferred() {
  let resolve!: (value: MeshDocument) => void
  let reject!: (error: Error) => void
  const promise = new Promise<MeshDocument>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

test('one batch commits once and validation, stale drafts and no-ops never modify history', () => {
  const doc = new DocumentSession(model())
  const base = doc.current
  const events: string[] = []
  const remove = doc.subscribe(({type, snapshot}) => {
    events.push(type + snapshot.revision)
  })
  const hidden = new Set(['a','b'])
  assert.ok(doc.edit(base, { type: 'visibility', hidden }))
  hidden.clear()
  const edited = doc.current
  assert.deepEqual([...edited.hidden], ['a','b'])
  assert.equal(base.hidden.size, 0)
  assert.equal(edited.steps[1].visible, 1)
  assert.equal(edited.parts[0].positions, base.parts[0].positions)
  assert.equal(doc.edit(base, { type: 'undo' }), false)
  assert.equal(doc.edit(edited, { type: 'visibility', hidden: edited.hidden }), false)
  assert.throws(() => doc.edit(edited, { type: 'visibility', hidden: new Set(['a','invalid']) }), /Unknown/)
  assert.equal(doc.current, edited)
  assert.ok(doc.edit(edited, { type: 'undo' }))
  assert.equal(doc.current.hidden.size, 0)
  remove()
  assert.ok(doc.edit(doc.current, { type: 'redo' }))
  assert.deepEqual([...doc.current.hidden], ['a','b'])
  assert.deepEqual(events, ['visibility1','undo2'])
})

test('restore preserves forward states until a new edit and never reuses their keys', () => {
  const doc = new DocumentSession(model())
  for (const id of ['a','b','c']) doc.edit(doc.current, { type: 'part', action: 'hide', id })
  assert.ok(doc.edit(doc.current, { type: 'restore', key: 1 }))
  assert.equal(doc.current.steps.length, 4)
  assert.deepEqual([...doc.current.hidden], ['a'])
  assert.ok(doc.edit(doc.current, { type: 'redo' }))
  assert.ok(doc.edit(doc.current, { type: 'part', action: 'show', id: '' }))
  assert.deepEqual(doc.current.steps.map(step => step.key), [0,1,2,4])
  assert.equal(doc.edit(doc.current, { type: 'restore', key: 3 }), false)
  assert.equal(doc.edit(doc.current, { type: 'redo' }), false)
  assert.equal(doc.current.revision, 6)
})

test('history is limited to the current state and 50 transitions', () => {
  const doc = new DocumentSession(model())
  for (let i = 0; i < 60; i++)
    doc.edit(doc.current, { type: 'part', action: i % 2 ? 'show' : 'hide', id: 'a' })
  assert.equal(doc.current.steps.length, 51)
  assert.equal(doc.current.steps[0].key, 10)
  assert.equal(doc.edit(doc.current, { type: 'restore', key: 9 }), false)
  for (let i = 0; i < 50; i++) assert.ok(doc.edit(doc.current, { type: 'undo' }))
  assert.equal(doc.edit(doc.current, { type: 'undo' }), false)
})

test('failed imports, invalid models and failed preparation preserve the previous revision', async () => {
  const doc = new DocumentSession(model())
  doc.edit(doc.current, { type: 'part', action: 'hide', id: 'b' })
  const base = doc.current
  const bad = model()
  bad.parts.push(bad.parts[0])
  await assert.rejects(doc.replace(async () => bad, () => assert.fail()), /duplicate/)
  await assert.rejects(doc.replace(async () => ({ ...model(), parts: [] }), () => assert.fail()), /Empty/)
  await assert.rejects(doc.replace(async () => { throw Error('parse') }, () => assert.fail()), /parse/)
  await assert.rejects(doc.replace(async () => model(), () => { throw Error('stage') }), /stage/)
  assert.equal(doc.current, base)
  assert.equal(doc.loading, false)
  assert.ok(doc.edit(base, { type: 'undo' }))
})

test('newest import wins even with identical part IDs and a late error from the previous job', async () => {
  const doc = new DocumentSession(model())
  doc.edit(doc.current, { type: 'part', action: 'hide', id: 'b' })
  const previous = doc.current
  const slow = deferred(), fast = deferred()
  let aborted = false
  const first = doc.replace(signal => {
    signal.onabort = () => { aborted = true }
    return slow.promise
  }, () => assert.fail())
  const prepared: string[] = []
  const second = doc.replace(() => fast.promise, parts => prepared.push(parts[0].id))
  slow.reject(Error('late'))
  assert.equal(await first, false)
  assert.ok(aborted && doc.loading)
  fast.resolve(model('New'))
  assert.ok(await second)
  assert.deepEqual(prepared, ['a'])
  assert.equal(doc.current.name, 'New')
  assert.equal(doc.current.generation, 2)
  assert.equal(doc.current.revision, 0)
  assert.equal(doc.current.steps.length, 1)
  assert.equal(doc.current.hidden.size, 0)
  assert.equal(doc.edit(previous, { type: 'undo' }), false)
  assert.equal(doc.loading, false)
})

test('cancel, an intervening edit and disposal discard late results before preparation', async () => {
  for (const action of ['cancel','edit','dispose']) {
    const doc = new DocumentSession(model())
    const job = deferred()
    const pending = doc.replace(() => job.promise, () => assert.fail())
    if (action === 'edit') doc.edit(doc.current, { type: 'part', action: 'hide', id: 'a' })
    else if (action === 'cancel') doc.cancel()
    else doc.dispose()
    assert.equal(doc.loading, false)
    job.resolve(model('Late'))
    assert.equal(await pending, false)
    assert.equal(doc.current.name, 'Drive')
    assert.equal(doc.current.revision, action === 'edit' ? 1 : 0)
    if (action === 'dispose') assert.equal(await doc.replace(async () => model(), () => assert.fail()), false)
  }
})

test('observer errors and reentrant edits cannot interrupt delivery of a committed change', t => {
  const doc = new DocumentSession(model())
  const log = t.mock.method(console, 'error', () => {})
  doc.subscribe(() => { throw Error('observer') })
  let nested = true
  doc.subscribe(({snapshot}) => { nested = doc.edit(snapshot, { type: 'undo' }) })
  assert.ok(doc.edit(doc.current, { type: 'part', action: 'hide', id: 'a' }))
  assert.equal(log.mock.callCount(), 1)
  assert.equal(nested, false)
  assert.equal(doc.current.revision, 1)
})
