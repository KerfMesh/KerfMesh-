import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { gearExample } from '../examples/gear-train'
import { importers } from '../src/sdk/importers'
import { restoreProject } from '../src/lib/project'
import { clearanceQuery, meshClearance, scanClearance, unpackProject, jointPoses } from '../src/sdk/engineering'

test('bundled gearbox is a reopenable project with three independent GLB occurrences', async () => {
  const bytes = new Uint8Array(gunzipSync(Buffer.from(await gearExample(), 'base64')))
  const { state, source } = unpackProject(bytes.buffer)
  const parts = await importers.glb(new Uint8Array(source).buffer, state.sourceName, 1)
  assert.equal(restoreProject(state, parts).size, 0)
  assert.deepEqual(parts.map(p => p.name), ['Input-20T','Idler-40T','Output-24T'])
  const poses = jointPoses(state.motion!, new Set(parts.map(p => p.id)))
  assert.deepEqual(poses.map(p => Math.round(p.angleRad * 180 / Math.PI)), [90,-45,75])
  assert.deepEqual(poses.map(p => p.originM[0]), [-.06, 0, .064])
  const train = state.motion!
  assert.ok(train.kind === 'revolute' && train.links)
  const pairs = train.links.map(link => [link.from,link.partId] as const)
  const gaps = meshClearance(clearanceQuery(parts,train,pairs))
  assert.deepEqual(gaps.map(row => (row.gapM*1000).toFixed(3)),['0.319','0.325'])
  const wrong = { ...train,links:[train.links[0],{ ...train.links[1],output:25 }] }
  const fault = meshClearance(clearanceQuery(parts,wrong,pairs))
  assert.deepEqual(fault.map(row => row.status), ['gap','crossing'])
  const scan = scanClearance(clearanceQuery(parts,wrong,pairs),
    {kind:'revolute',startRad:0,endRad:Math.PI/2,samples:7})
  assert.equal(scan.pairs[0].firstCrossing,undefined)
  assert.equal(scan.pairs[1].firstCrossing,2)
  assert.equal(scan.pairs[1].minimum,2)
  assert.equal(scan.pairs[0].rotation?.status,'separated')
  const first = scan.pairs[1].rotation
  assert.ok(first?.status === 'contact')
  assert.ok(Math.abs(first.angleRad * 180 / Math.PI - 26.205858) < 1e-5)
  const at = (angleRad: number) => meshClearance(clearanceQuery(parts,{...wrong,angleRad},[pairs[1]]))[0]
  assert.equal(at(first.angleRad - 1e-4).status,'gap')
  assert.equal(at(first.angleRad).status,'contact')
  assert.equal(at(first.angleRad + 1e-4).status,'crossing')
  assert.equal((scan.pairs[1].readings[1].gapM*1000).toFixed(3),'0.130')
  assert.deepEqual(scan.pairs.map(p=>p.readings[6]),fault)
})
