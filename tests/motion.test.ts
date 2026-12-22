import { archive } from '../src/lib/project/archive'
import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { centeredFrame, checkedMotion, jointPoses, type MotionStudy } from '../src/sdk/engineering'
import { poseMesh } from '../src/sdk/joint-display'
import { packProject, unpackProject } from '../src/lib/project'

const ids = new Set(['left/1', 'right/1'])
const frame = centeredFrame('left/1', [1,2,3], 'Z')
const link = { partId: 'right/1', originM: [3,2,3] as const, input:20, output:40, reverse:true }
const study = { kind:'revolute', frame, angleRad:Math.PI/2, link } as const

test('the driven and linked occurrences turn about independent world pivots', () => {
  const [a,b] = jointPoses(study, ids)
  assert.equal(a.angleRad, Math.PI/2)
  assert.equal(b.angleRad, -Math.PI/4)
  assert.equal(jointPoses({ ...study, link:{ ...link, reverse:false } },ids)[1].angleRad, Math.PI/4)
  for (const pose of [a,b]) {
    const c = new Vector3(...pose.originM)
    const mesh = new Mesh(new BoxGeometry().translate(...pose.originM), new MeshBasicMaterial())
    const data = mesh.geometry.getAttribute('position').array.slice()
    for (let i = 0; i < 2; i++) {
      poseMesh(mesh, pose)
      mesh.updateMatrix()
      assert.ok(c.clone().applyMatrix4(mesh.matrix).distanceTo(c) < 1e-12)
      const point = c.clone().add(new Vector3(1,0,0)).applyMatrix4(mesh.matrix).sub(c)
      assert.ok(point.distanceTo(new Vector3(Math.cos(pose.angleRad), Math.sin(pose.angleRad),0)) < 1e-12)
    }
    assert.deepEqual(mesh.geometry.getAttribute('position').array, data)
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
})

test('a prismatic guide handles signed metres along an arbitrary cylinder direction', () => {
  const cylinder = { ...frame, reference:'Cylinder' as const, direction:[0,0.6,0.8] as const }
  const slide = { kind:'prismatic', frame:cylinder, distanceM:-0.05 } as const
  const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial())
  const [pose] = jointPoses(slide,ids)
  poseMesh(mesh, pose)
  assert.ok(mesh.position.distanceTo(new Vector3(0,-0.03,-0.04)) < 1e-12)
  assert.equal(mesh.quaternion.w, 1)
  const rest = poseMesh(mesh, { ...pose, distanceM: 0 })
  assert.ok(rest.tip.equals(rest.pivot))
  assert.ok(mesh.position.equals(new Vector3()))
  mesh.geometry.dispose()
  mesh.material.dispose()
})

test('reject unknown parts, self links, invalid frames, unsafe ratios and out-of-range travel', () => {
  for (const change of [
    { angleRad: NaN }, { angleRad: 7 }, { kind:'free' },
    { frame:{...frame, partId:'other'} }, { frame:{...frame, direction:[0,0,2]} },
    { frame:{...frame, direction:[0,1,0]} }, { frame:{...frame, originM:[1,NaN,0]} },
    { link:{...link, partId:frame.partId} }, { link:{...link, output:0} },
    { link:{...link, input:3.2} }, { link:{...link, reverse:'true'} },
    { kind:'prismatic', distanceM:0 }, { kind:'prismatic', link:undefined, distanceM:0.11 },
  ]) assert.throws(() => checkedMotion({ ...study, ...change } as MotionStudy,ids))
})

test('only projects with a validated study require v2 and the rest model stays unchanged', async () => {
  const base = { sourceName:'pair.step', scale:1, occurrenceIds:[...ids], hidden:[],
    assignments:[], gravityMps2:[0,0,0] as const }
  const bytes = new Uint8Array([99,11,72])
  for (const motion of [undefined, study]) {
    const buffer = await packProject({ ...base, motion }, bytes).arrayBuffer()
    assert.ok(new TextDecoder().decode(buffer).includes('"version":' + (motion ? 2 : 1)))
    const restored = unpackProject(buffer)
    assert.deepEqual(restored.state.motion, motion)
    assert.deepEqual(restored.source, bytes)
  }
  assert.throws(() => packProject({ ...base, motion:study, occurrenceIds:['left/1'] },bytes))
})

const first = { ...link, from:frame.partId }
const last = { ...link, partId:'output', from:link.partId, input:40, output:24, originM:[5,2,3] as const }
const train = { kind:'revolute', frame, angleRad:Math.PI/2, links:[first,last] } as const
const shafts = new Set([...ids, 'output'])

test('compound drives propagate signed angles and branch independently at any driver position', () => {
  for (const angleRad of [Math.PI/2, -1, 0, 2*Math.PI]) {
    const drive = { ...train, angleRad }
    const poses = jointPoses(drive,shafts)
    assert.ok(Math.abs(poses[2].angleRad - angleRad * 5/6) < 1e-12)
    assert.deepEqual(poses[2].originM, last.originM)
    const branch = jointPoses({ ...drive, links:[first, { ...last, from:frame.partId }] },shafts)
    assert.ok(Math.abs(branch[2].angleRad + angleRad * 5/3) < 1e-12)
    const switched = jointPoses({ ...drive, links:[{ ...first, reverse:false }, last] },shafts)
    assert.ok(Math.abs(switched[2].angleRad + angleRad * 5/6) < 1e-12)
  }
})

test('reject cycles, repeated placements, unconnected inputs and excessive drive ratios', () => {
  for (const links of [
    [], [first], [last, first], [first, first], [first,{ ...last,partId:frame.partId }],
    [first,{ ...last,from:'other' }], [first,{ ...last,from:'output' }],
    [{ ...first,from:'output' },last], [first,{ ...last,output:0 }],
    [{ ...first,input:10000,output:1 }, { ...last,input:10000,output:1 }],
    [{ ...first,input:1,output:10000 }, { ...last,input:1,output:10000 }],
  ]) assert.throws(() => checkedMotion({ ...train,links },shafts))
  assert.throws(() => checkedMotion({ ...train,link },shafts))
  assert.throws(() => checkedMotion({ ...train,kind:'prismatic',distanceM:0 } as unknown as MotionStudy,shafts))
  const chain = Array.from({length:13}, (_, i) => ({ ...first, from:i ? String(i) : frame.partId, partId:String(i+1) }))
  const parts = new Set([frame.partId,...chain.map(item => item.partId)])
  assert.equal(jointPoses({ ...train, links:chain.slice(0,12) },parts).length,13)
  assert.throws(() => checkedMotion({ ...train, links:chain },parts))
})

test('multi-stage projects keep v3 connections and reject mismatched format versions', async () => {
  const base = { sourceName:'train.glb', scale:1, occurrenceIds:[...shafts], hidden:['output'],
    assignments:[], gravityMps2:[0,0,0] as const }
  const source = new Uint8Array([1,2,3])
  const bytes = await packProject({ ...base, motion:train },source).arrayBuffer()
  const result = unpackProject(bytes)
  assert.deepEqual(result.state.motion, train)
  assert.deepEqual(result.state.hidden, ['output'])
  assert.ok(new TextDecoder().decode(bytes).includes('"version":3'))
  for (const [version,motion] of [[2,train],[3,study],[3,undefined]] as const) {
    const metadata = new TextEncoder().encode(JSON.stringify({ format:'KerfMesh',version,...base,motion }))
    const invalid = await archive(metadata,'source.glb',source).arrayBuffer()
    assert.throws(() => unpackProject(invalid),/version/)
  }
})
