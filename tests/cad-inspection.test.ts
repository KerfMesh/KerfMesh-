import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, OrthographicCamera, Vector3 } from 'three'
import { CadInspection } from '../src/sdk/cad-inspection'
import { BRepSession, type BRepModel, type KernelDistance } from '../src/sdk/kernel'
import type { Reading } from '../src/sdk/contracts'
import { openStep } from '../src/sdk/step'

async function inspection(minimum: BRepModel['minimum'], properties?: BRepModel['properties']) {
  const readings: Reading[] = []
  const camera = new OrthographicCamera()
  const tool = new CadInspection(camera, value => readings.push(value))
  const part = { id: 'sample', name: 'Box', lift: 0, shade: 0, positions: new Float32Array(18),
    faceIds: ['A', 'B'], triangleFaces: new Uint32Array([0, 1]) }
  tool.model = new BRepSession({ name: 'fixture', formats: ['step'],
    async open() { return { shapeRevision: 1, parts: [part], minimum, properties, dispose() {} } },
  })
  await tool.model.open('step', new ArrayBuffer(1))
  tool.active = true
  const object = new Mesh()
  object.name = part.id
  function hit(faceIndex: number) {
    tool.hit({ object, faceIndex, distance: 1, point: new Vector3(1, 1, 1) })
  }
  return { tool, camera, hit, last: () => readings.at(-1)! }
}

const gap: KernelDistance = { status: 'ok', metres: 0.025, toleranceMetres: 1e-10,
  witnesses: [[0,0,0],[0.025,0,0]] }

test('CAD projection uses kernel endpoints, survives orbit and clears on hide', async () => {
  const { tool, hit, camera, last } = await inspection(async () => gap)
  hit(0)
  hit(0)
  assert.match(last().error!, /different/)
  hit(1)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(last().provenance?.source, 'brep')
  assert.deepEqual(last().witnesses,[{part:'sample',pointM:[0,0,0]},{part:'sample',pointM:[.025,0,0]}])
  assert.deepEqual(last().deltaMM, [25,0,0])
  assert.equal(last().mm, 25)
  const markers = last().markers
  camera.rotateY(0.5)
  camera.updateMatrixWorld()
  tool.project()
  assert.notDeepEqual(last().markers, markers)
  assert.equal(last().mm, 25)
  tool.sync(new Set(['sample']))
  assert.deepEqual(last(), { markers: [] })
  tool.model?.dispose()
})

test('clearing a pending CAD measurement suppresses a late worker reply', async () => {
  let finish!: (answer: KernelDistance) => void
  const { tool, hit, last } = await inspection(() => new Promise(resolve => { finish = resolve }))
  hit(0)
  hit(1)
  assert.equal(last().calculating, true)
  tool.reset()
  finish(gap)
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(last(), { markers: [] })
  tool.model?.dispose()
})

test('oversized and invalid STEP inputs fail before worker startup', async () => {
  const { signal } = new AbortController()
  await assert.rejects(openStep(new File(['bad'], 'bad.stp'), signal), /Part 21/)
  const limit = 25 * 1024 * 1024
  const atLimit = new File([new ArrayBuffer(limit)], 'limit.step')
  await assert.rejects(openStep(atLimit, signal), /Part 21/)
  await assert.rejects(openStep(new File([atLimit, 'x'], 'big.step'), signal), /25 MiB/)
})

test('native axis spacing supplements the finite minimum and clears at the next pick', async () => {
  const { tool, last, hit } = await inspection(async () => ({ ...gap, surfaces: [
    { kind: 'cylinder', originM: [0,0,0], direction: [0,0,1], radiusM: 0.005 },
    { kind: 'cylinder', originM: [0.037,0,0], direction: [0,0,1], radiusM: 0.007 },
  ] }))
  hit(0)
  hit(1)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(last().mm, 25)
  assert.equal(last().comparison?.spacingM, 0.037)
  assert.deepEqual(last().angleReference,{kind:'axes',directions:[[0,0,1],[0,0,1]]})
  assert.equal(last().features?.[1].surface?.kind, 'cylinder')
  assert.equal(last().features?.[1].cadFace?.faceId, 'B')
  hit(0)
  assert.equal(last().comparison, undefined)
  tool.model?.dispose()
})

test('single CAD face uses native cylinder dimensions and trimmed area without inventing a solver tolerance',async()=>{
  const {saveFeature}=await import('../src/sdk/engineering')
  const {hit,last,tool}=await inspection(async()=>gap,async()=>({
    solid:null,surfaceAreaM2:.1,faceAreaM2:.0002,
    surface:{kind:'cylinder',originM:[0,0,0],direction:[0,0,1],radiusM:.005}
  }))
  hit(0)
  await new Promise(resolve=>setImmediate(resolve))
  const reading=last()
  assert.deepEqual(reading.single?.choices.map(c=>c.value),[5,10,200])
  const r=saveFeature(tool.model!.parts,reading,'radius',{title:'Bore',note:''})
  assert.deepEqual(r.witnesses[0].pointM,[0,0,1])
  assert.equal(r.provenance.source,'brep')
  assert.equal(r.provenance.toleranceMetres,null)
  tool.model?.dispose()
})

test('second CAD face supersedes a late single-face property result',async()=>{
  let finish!:()=>void
  const {hit,last,tool}=await inspection(async()=>gap,()=>new Promise(resolve=>{
    finish=()=>resolve({surfaceAreaM2:1,faceAreaM2:.1,solid:null})
  }))
  hit(0)
  hit(1)
  finish()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(last().single,undefined)
  assert.equal(last().mm,25)
  tool.model?.dispose()
})
