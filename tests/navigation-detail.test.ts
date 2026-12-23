import test from 'node:test'
import { strict as assert } from 'node:assert'
import { Mesh, OrthographicCamera, Plane, Raycaster, Scene, Vector3 } from 'three'
import { assemblyFixture } from '../src/sdk/assembly-fixture'
import { importers } from '../src/sdk/importers'
import { partBounds,type ImportProgress } from '../src/sdk/import-progress'
import { prepareNavigation, NavigationPulse } from '../src/sdk/navigation-detail'
import { anchorAt, reading } from '../src/sdk/inspection'
import { release, stage, stageInSteps } from '../src/sdk/mesh-stage'
import { softwareRenderer } from '../src/sdk/software'
import { DocumentSession } from '../src/sdk/session'

async function spacers() {
  const {file,files}=assemblyFixture(100000)
  const model=JSON.parse(await file.text())
  const bin=await files[0].arrayBuffer()
  const load=(progress?:(snapshot:ImportProgress)=>void)=>importers.gltf(
    new TextEncoder().encode(JSON.stringify(model)).buffer,file.name,1,[{name:files[0].name,bytes:bin}],progress)
  return {model,bin,load}
}

test('progress contains independent, bounded snapshots of decoded world boxes',async()=>{
  const {load}=await spacers()
  const updates:ImportProgress[]=[]
  const parts=await load(p=>updates.push(p))
  assert.equal(updates.length,16)
  assert.equal(updates[0].parts,32)
  assert.equal(updates[0].triangles,6400)
  assert.equal(updates[0].finishing,false)
  assert.equal(updates.at(-1)?.finishing,true)
  assert.equal(updates.at(-1)?.triangles,100000)
  for (const update of updates) {
    assert.equal(update.boxes.length,update.parts*6)
    assert.deepEqual([...update.boxes.slice(-6)],partBounds(parts[update.parts-1].positions))
  }
  updates[0].boxes.fill(0)
  assert.notEqual(updates[1].boxes[0],0)
})

test('an image-free GLB reports progress and retains instancing across 500 nodes',async()=>{
  const {model,bin}=await spacers()
  delete model.buffers[0].uri
  const json=JSON.stringify(model)
  const n=Math.ceil(json.length/4)*4
  const bytes=new ArrayBuffer(n+28+bin.byteLength)
  new Uint32Array(bytes,0,5).set([0x46546c67,2,bytes.byteLength,n,0x4e4f534a])
  new Uint8Array(bytes,20,n).set(new TextEncoder().encode(json.padEnd(n)))
  new Uint32Array(bytes,20+n,2).set([bin.byteLength,0x004e4942])
  new Uint8Array(bytes,28+n).set(new Uint8Array(bin))
  const updates:ImportProgress[]=[]
  const parts=await importers.glb(bytes,'Trays.glb',1,[],p=>updates.push(p))
  assert.equal(updates.at(-1)?.parts,500)
  assert.ok(parts.every(p=>p.repeat?.base===parts[0].positions))
})

test('cancellation or failure after a preview preserves the committed selection history',async()=>{
  const {model,load}=await spacers()
  const initial={parts:(await load()).slice(0,2),name:'old',sample:false}
  const session=new DocumentSession(initial)
  session.edit(session.current,{type:'part',action:'hide',id:'1'})
  const before=session.current
  let updates=0
  const replaced=await session.replace(async signal=>({...initial,parts:await load(()=>{
    if (signal.aborted) return
    updates++
    session.cancel()
  })}),()=>assert.fail('committed a preview'))
  assert.equal(replaced,false)
  assert.equal(updates,1)
  model.nodes.at(-1).mesh=999
  await assert.rejects(session.replace(async()=>({...initial,parts:await load(()=>updates++)}),
    ()=>assert.fail('committed invalid geometry')),/Invalid glTF reference/)
  assert.ok(updates>1)
  assert.equal(session.current,before)
  assert.ok(session.current.hidden.has('1'))
})

test('shared navigation proxies leave inspection streams, picks, zoom, cuts and settled pixels intact',async()=>{
  const {load}=await spacers()
  const parts=await load()
  const s=stage(parts,false)
  const scene=new Scene()
  scene.add(...s.next)
  const camera=new OrthographicCamera(-.8,.8,.6,-.6,.01,10)
  camera.position.z=3
  let pixels=new Uint8ClampedArray(0)
  const renderer=softwareRenderer({getContext:()=>({
    createImageData:(width:number,height:number)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData:(image:ImageData)=>{pixels=image.data.slice()},
  })} as unknown as HTMLCanvasElement)
  const previous=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio')
  try {
    Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1})
    renderer.setSize(480,360)
    renderer.render(scene,camera)
    const baseline=pixels
    prepareNavigation(parts)
    assert.ok(parts[0].navigation)
    assert.ok(parts.every(p=>p.navigation===parts[0].navigation))
    assert.ok(parts[0].navigation.length<parts[0].positions.length*.7)
    assert.equal(renderer.render(scene,camera,''),500)
    assert.ok(!pixels.every((v,i)=>v===baseline[i]))
    assert.equal(renderer.render(scene,camera,'1'),499)
    const anchors=[0,1].map(i=>{
      const ray=new Raycaster(new Vector3((i-12)*.044+.013,9.5*.044,1),new Vector3(0,0,-1))
      const [hit]=ray.intersectObjects<Mesh>(s.next)
      assert.equal(hit.object.name,parts[i].id)
      assert.equal(hit.object.geometry.getAttribute('position').array,parts[i].positions)
      return anchorAt(hit,'surface')!
    })
    assert.ok(Math.abs(reading(anchors,camera).mm!-44)<.0001)
    assert.equal(renderer.render(scene,camera),0)
    assert.deepEqual(pixels,baseline)
    renderer.clippingPlanes=[new Plane(new Vector3(-1,0,0),0)]
    assert.equal(renderer.render(scene,camera,''),0)
    renderer.clippingPlanes=[]
    camera.zoom=5
    camera.updateProjectionMatrix()
    assert.equal(renderer.render(scene,camera,''),0)
  } finally {
    renderer.dispose()
    s.next.forEach(release)
    s.materials.dispose()
    if (previous) Object.defineProperty(globalThis,'devicePixelRatio',previous)
    else Reflect.deleteProperty(globalThis,'devicePixelRatio')
  }
})

test('preview stops once after the final input, cancellation clears the pending draw',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let draws=0
  const pulse=new NavigationPulse(()=>draws++)
  pulse.move()
  t.mock.timers.tick(140)
  pulse.move()
  t.mock.timers.tick(159)
  assert.ok(pulse.active)
  assert.equal(draws,0)
  t.mock.timers.tick(1)
  assert.equal(pulse.active,false)
  assert.equal(draws,1)
  pulse.move()
  pulse.stop()
  t.mock.timers.tick(200)
  assert.equal(draws,1)
})

test('incremental staging yields, honors cancellation, then prepares a clean replacement',async()=>{
  const {load}=await spacers()
  const parts=await load()
  const job=new AbortController()
  const checkpoints:number[]=[]
  let interrupted=0
  await assert.rejects(stageInSteps(parts,false,job.signal,count=>{
    interrupted=count
    setTimeout(()=>job.abort(),0)
  }),{name:'AbortError'})
  assert.ok(interrupted>0 && interrupted<=48)
  const next=await stageInSteps(parts,true,new AbortController().signal,n=>checkpoints.push(n))
  try {
    assert.ok(checkpoints.length>=11)
    assert.equal(checkpoints.at(-1),500)
    assert.equal(next.batches?.instances,500)
    assert.deepEqual(next.next.map(m=>m.name),parts.map(p=>p.id))
  } finally {
    next.batches?.dispose()
    next.materials.dispose()
    next.next.forEach(release)
  }
})
