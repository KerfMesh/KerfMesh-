import test from 'node:test'
import assert from 'node:assert/strict'
import { CommandScope, type Command, type CommandEvent } from '../src/platform/commands'

const fit: Command<'fit'> = {
  id: 'fit', label: 'Fit', group: 'View', shortcut: 'Shift+F',
  tool: { slot: 'view', caption: 'Fit' }, run: () => {},
}

test('registers immutable metadata and rejects duplicate IDs, chords and invalid definitions', () => {
  const scope = new CommandScope([fit])
  assert.ok(Object.isFrozen(scope.items) && Object.isFrozen(scope.items[0]))
  assert.ok(Object.isFrozen(scope.items[0].tool))
  assert.equal('run' in scope.items[0], false)
  assert.throws(() => new CommandScope([fit, fit]), /Duplicate command/)
  assert.throws(() => new CommandScope([fit, { ...fit, id: 'other' }]), /Duplicate shortcut/)
  assert.throws(() => new CommandScope([{ ...fit, id: 'bad id' }]), /Invalid command/)
  assert.throws(() => new CommandScope([{ ...fit, shortcut: 'Shift+Foo' }]), /Invalid shortcut/)
  // @ts-expect-error only registered IDs can be dispatched
  assert.equal(scope.execute('absent'), false)
})

test('same IDs are independent and foreground and disabled state are checked at dispatch', () => {
  let visible = false, empty = true, count = 0
  const scope = new CommandScope([{ ...fit, disabled: () => empty ? 'Empty' : undefined,
    run: () => { count++ } }], () => visible)
  const other = new CommandScope([fit])
  const events: CommandEvent<'fit'>[] = []
  const unsubscribe = scope.subscribe(event => events.push(event))
  assert.equal(scope.execute('fit'), false)
  visible = true
  assert.equal(scope.execute('fit'), false)
  empty = false
  assert.equal(scope.execute('fit'), true)
  assert.equal(count, 1)
  other.execute('fit')
  unsubscribe()
  scope.execute('fit')
  assert.deepEqual(events, [{ id: 'fit', type: 'started' }, { id: 'fit', type: 'completed' }])
  scope.dispose()
  assert.equal(other.execute('fit'), true)
  assert.equal(scope.execute('fit'), false)
  assert.throws(() => scope.subscribe(() => {}), /disposed/)
})

test('late completion cannot end a newer operation after cancellation', async () => {
  const signals: AbortSignal[] = []
  const finish: (() => void)[] = []
  const scope = new CommandScope([{ ...fit, run: signal => new Promise<void>(resolve => {
    signals.push(signal)
    finish.push(resolve)
  }) }])
  const events: string[] = []
  scope.subscribe(event => events.push(event.type))
  assert.ok(scope.execute('fit'))
  assert.equal(scope.execute('fit'), false)
  scope.cancel('fit')
  scope.cancel('fit')
  assert.ok(signals[0].aborted)
  assert.ok(scope.execute('fit'))
  finish[0]()
  await Promise.resolve()
  assert.equal(scope.execute('fit'), false)
  finish[1]()
  await Promise.resolve()
  assert.deepEqual(events, ['started', 'cancelled', 'started', 'completed'])
})

test('dispose aborts pending commands once and ignores stale failures', async () => {
  const events: string[] = []
  const scope = new CommandScope([{ ...fit, run: signal => new Promise<void>((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')))
  }) }])
  scope.subscribe(event => events.push(event.type))
  scope.execute('fit')
  scope.dispose()
  scope.dispose()
  await Promise.resolve()
  assert.deepEqual(events, ['started', 'cancelled'])
})

test('failed commands report the cause, release their slot and permit retry', async () => {
  const error = new Error('no surface')
  let failed = false
  const scope = new CommandScope([{ ...fit, run: async () => { if (!failed) throw error } }])
  const events: string[] = []
  scope.subscribe(event => {
    events.push(event.type)
    if (event.type === 'failed') failed = event.error === error
  })
  scope.execute('fit')
  await Promise.resolve()
  assert.ok(failed)
  assert.ok(scope.execute('fit'))
  await Promise.resolve()
  assert.deepEqual(events, ['started', 'failed', 'started', 'completed'])
})
