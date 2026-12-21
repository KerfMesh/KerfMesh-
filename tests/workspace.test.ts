import test from 'node:test'
import assert from 'node:assert/strict'
import { ApplicationRegistry } from '../src/platform'
import { ApplicationWorkspace } from '../src/platform/workspace'
import { format, pick, plate, spacing } from '../src/drawing/plate'
import { home, zoom } from '../src/drawing/view'

test('retains one instance per visited ID and isolates independent workspaces', async () => {
  const registry = new ApplicationRegistry<string>()
  const events: string[] = []
  for (const mode of ['2d', '3d'] as const) {
    registry.register({ id: 'demo.app-' + mode, mode, name: mode, mount(target) {
      events.push('open ' + target)
      return () => { events.push('close ' + target) }
    } })
  }
  const first = new ApplicationWorkspace(registry, id => 'A/' + id)
  const second = new ApplicationWorkspace(registry, id => 'B/' + id)
  await first.show('demo.app-3d')
  await first.show('demo.app-2d')
  await first.show('demo.app-3d')
  await second.show('demo.app-2d')
  await first.close()
  await first.close()
  assert.equal(second.activeId, 'demo.app-2d')
  assert.equal(first.activeId, undefined)
  await second.close()
  assert.deepEqual(events, ['open A/demo.app-3d', 'open A/demo.app-2d', 'open B/demo.app-2d',
    'close A/demo.app-3d', 'close A/demo.app-2d', 'close B/demo.app-2d'])
})

test('failed and overlapping launches preserve the foreground instance', async () => {
  const registry = new ApplicationRegistry<string>()
  registry.register({ id: 'demo.ok', name: 'Viewer', mode: '3d', mount: () => () => {} })
  let reject!: (error: Error) => void
  registry.register({ id: 'demo.slow', name: 'Drawing', mode: '2d',
    mount: () => new Promise((_, fail) => { reject = fail }) })
  const workspace = new ApplicationWorkspace(registry, id => id)
  await workspace.show('demo.ok')
  await assert.rejects(workspace.show('demo.missing'), /Unknown/)
  const opening = workspace.show('demo.slow')
  await assert.rejects(workspace.show('demo.ok'), /transition/)
  await assert.rejects(workspace.close(), /transition/)
  reject(new Error('broken'))
  await assert.rejects(opening, /broken/)
  assert.equal(workspace.activeId, 'demo.ok')
  await workspace.close()
})

test('cleanup continues after failure and retries only failed hosts', async () => {
  const registry = new ApplicationRegistry<string>()
  let attempts = 0, released = 0
  registry.register({ id: 'demo.retry', mode: '2d', name: 'Retry',
    mount: () => () => { if (++attempts === 1) throw new Error('failed') } })
  registry.register({ id: 'demo.ok', mode: '3d', name: 'OK', mount: () => () => { released++ } })
  const workspace = new ApplicationWorkspace(registry, id => id)
  await workspace.show('demo.retry')
  await workspace.show('demo.ok')
  await assert.rejects(workspace.close(), AggregateError)
  assert.equal(released, 1)
  await workspace.close()
  assert.equal(attempts, 2)
  assert.equal(released, 1)
})

test('fixture centres retain signed SI offsets across pick order and display conversion', () => {
  const [a, b, c, d, e] = plate.holes
  assert.equal(format(spacing(a, b).distance, 'mm'), '120.00')
  assert.equal(format(spacing(a, d).distance, 'mm'), '60.00')
  const pair = spacing(a, c)
  assert.equal(pair.dx, 0.12)
  assert.equal(pair.dy, -0.06)
  assert.equal(format(pair.distance, 'mm'), '134.16')
  assert.equal(format(pair.distance, 'in'), '5.282')
  assert.equal(spacing(c, a).dy, 0.06)
  assert.equal(spacing(c, a).dx, -0.12)
  assert.equal(spacing(e, a).distance, pair.distance / 2)
  assert.deepEqual(pick([a], a), [])
  assert.deepEqual(pick([a], b), [a, b])
  assert.deepEqual(pick([a, b], e), [e])
})

test('drawing zoom anchors the cursor, clamps zoom and restores fit', () => {
  const view = zoom(home, 2, { x: 70, y: -40 })
  assert.deepEqual(view, { x: -70, y: 40, scale: 2 })
  assert.equal(zoom(view, 10).scale, 6)
  assert.deepEqual(zoom(view, 0.1), home)
})
