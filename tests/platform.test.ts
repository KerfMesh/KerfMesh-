import test from 'node:test'
import assert from 'node:assert/strict'
import { ApplicationHost, ApplicationRegistry, type ApplicationMode } from '../src/platform'

function fixture() {
  const events: string[] = []
  const registry = new ApplicationRegistry<string>()
  for (const mode of ['2d', '3d', 'hybrid'] as const) {
    registry.register({
      id: 'test.app-' + mode, name: mode, mode,
      mount(target) {
        events.push('mount ' + mode + ' ' + target)
        return () => { events.push('close ' + mode + ' ' + target) }
      },
    })
  }
  return { events, registry, host: new ApplicationHost(registry, 'A') }
}

test('registers all modes without mounting; duplicate and invalid manifests rejected', () => {
  const { events, registry } = fixture()
  assert.deepEqual(registry.list().map(x => x.mode), ['2d', '3d', 'hybrid'])
  assert.deepEqual(events, [])
  const entry = { id: 'test.app-2d', name: 'Other', mode: '2d' as ApplicationMode, mount: () => () => {} }
  assert.throws(() => registry.register(entry), /Duplicate/)
  assert.throws(() => registry.register({ ...entry, id: 'invalid' }), /namespaced/)
  assert.throws(() => registry.register({ ...entry, id: 'test.empty', name: ' ' }), /manifest/)
  assert.throws(() => registry.register({ ...entry, id: 'test.invalid', mode: 'invalid' as ApplicationMode }), /manifest/)
  assert.ok(Object.isFrozen(registry.list()[0]))
  assert.equal('mount' in registry.list()[0], false)
})

test('switches 3D to 2D to hybrid; same ID and repeated close are no-ops', async () => {
  const { events, host } = fixture()
  await host.activate('test.app-3d')
  await host.activate('test.app-3d')
  await host.activate('test.app-2d')
  await host.activate('test.app-hybrid')
  assert.equal(host.activeId, 'test.app-hybrid')
  await host.close()
  await host.close()
  assert.equal(host.activeId, undefined)
  assert.deepEqual(events, [
    'mount 3d A', 'close 3d A', 'mount 2d A', 'close 2d A',
    'mount hybrid A', 'close hybrid A',
  ])
})

test('unknown ID leaves active application intact; hosts are independent', async () => {
  const { registry, host, events } = fixture()
  const second = new ApplicationHost(registry, 'B')
  await host.activate('test.app-3d')
  await second.activate('test.app-2d')
  await assert.rejects(host.activate('test.missing'), /Unknown/)
  assert.equal(host.activeId, 'test.app-3d')
  await second.close()
  assert.equal(host.activeId, 'test.app-3d')
  assert.deepEqual(events, ['mount 3d A', 'mount 2d B', 'close 2d B'])
})

test('awaits async cleanup and rejects overlapping operations', async () => {
  const { registry, host, events } = fixture()
  let complete!: () => void
  registry.register({
    id: 'test.slow', name: 'Slow', mode: '2d',
    mount: () => () => new Promise<void>(resolve => { complete = resolve }),
  })
  await host.activate('test.slow')
  const switching = host.activate('test.app-3d')
  assert.deepEqual(events, [])
  await assert.rejects(host.activate('test.app-2d'), /transition/)
  await assert.rejects(host.close(), /transition/)
  complete()
  await switching
  assert.equal(host.activeId, 'test.app-3d')
  assert.deepEqual(events, ['mount 3d A'])
})

test('mount failure leaves host inactive and allows recovery', async () => {
  const { registry, host, events } = fixture()
  registry.register({
    id: 'test.broken', name: 'Broken', mode: 'hybrid',
    mount: async () => { throw new Error('mount failed') },
  })
  await host.activate('test.app-3d')
  await assert.rejects(host.activate('test.broken'), /mount failed/)
  assert.equal(host.activeId, undefined)
  await host.activate('test.app-2d')
  assert.deepEqual(events, ['mount 3d A', 'close 3d A', 'mount 2d A'])
})

test('cleanup failure prevents replacement and permits retry', async () => {
  const { registry, host, events } = fixture()
  let attempts = 0
  registry.register({
    id: 'test.retry', name: 'Retry', mode: '3d',
    mount: () => () => { if (++attempts === 1) throw new Error('cleanup failed') },
  })
  await host.activate('test.retry')
  await assert.rejects(host.activate('test.app-2d'), /cleanup failed/)
  assert.equal(host.activeId, 'test.retry')
  assert.deepEqual(events, [])
  await host.activate('test.app-2d')
  assert.equal(host.activeId, 'test.app-2d')
  assert.equal(attempts, 2)
})
