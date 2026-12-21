import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, loadLayout, moveTool, panelBounds, saveLayout } from '../src/viewer/layout'

test('layout reorders controls without mutating a committed order', () => {
  const base = defaults()
  assert.deepEqual(moveTool(base.order, 'fit', -1).slice(0, 3), ['undo', 'fit', 'redo'])
  assert.deepEqual(moveTool(base.order, 'undo', -1), base.order)
  assert.deepEqual(moveTool(base.order, 'visibility', 1), base.order)
  assert.deepEqual(base, defaults())
})

test('panel size preserves the other axis and the saved preference on small screens', () => {
  const layout = { ...defaults(), width: 460, height: 475 }
  assert.equal(panelBounds(layout, false, 761, 680).value, 426)
  assert.equal(panelBounds(layout, true, 360, 540).value, 315)
  assert.equal(panelBounds(layout, false, 1280, 680).value, 460)
  assert.equal(panelBounds(layout, true, 390, 740).value, 475)
  assert.equal(panelBounds(defaults(), true, 320, 390).value, 208)
  assert.equal(panelBounds({ ...layout, width: 1e9 }, false, 1920, 800).value, 480)
})

test('layout preferences tolerate blocked storage, bad JSON, obsolete IDs and corrupted sizes', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw Error('blocked') } })
    assert.deepEqual(loadLayout(), defaults())
    assert.equal(saveLayout(defaults()), false)
    let raw = '{'
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: () => raw, setItem: (_: string, text: string) => { raw = text },
    } })
    assert.deepEqual(loadLayout(), defaults())
    raw = JSON.stringify({ side: 'up', width: -22, height: 'huge', icons: 1,
      order: ['fit', 'removed', 'fit', null], hidden: ['section', 'section', 'other'] })
    const result = loadLayout()
    assert.deepEqual(result.order, ['fit', ...defaults().order.filter(id => id !== 'fit')])
    assert.deepEqual(result.hidden, ['section'])
    assert.equal(result.side, 'left')
    assert.equal(result.width, undefined)
    assert.equal(result.height, undefined)
    assert.equal(result.icons, false)
    const layout = { ...result, width: 331, height: 289, icons: true }
    assert.ok(saveLayout(layout))
    assert.deepEqual(loadLayout(), layout)
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
