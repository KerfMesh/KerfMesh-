import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { gearExample } from '../examples/gear-train'
import { importers } from '../src/sdk/importers'
import { restoreProject } from '../src/lib/project'
import { unpackProject, jointPoses } from '../src/sdk/engineering'

test('bundled gearbox is a reopenable project with three independent GLB occurrences', async () => {
  const bytes = new Uint8Array(gunzipSync(Buffer.from(await gearExample(), 'base64')))
  const { state, source } = unpackProject(bytes.buffer)
  const parts = await importers.glb(new Uint8Array(source).buffer, state.sourceName, 1)
  assert.equal(restoreProject(state, parts).size, 0)
  assert.deepEqual(parts.map(p => p.name), ['Input-20T','Idler-40T','Output-24T'])
  const poses = jointPoses(state.motion!, new Set(parts.map(p => p.id)))
  assert.deepEqual(poses.map(p => Math.round(p.angleRad * 180 / Math.PI)), [90,-45,75])
  assert.deepEqual(poses.map(p => p.originM[0]), [-.06, 0, .064])
})
