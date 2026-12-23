import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Box3, BufferAttribute, OrthographicCamera, Plane, Raycaster, Scene, Vector3 } from 'three'
import { assemblyFixture } from '../src/sdk/assembly-fixture'
import { DrawMeter } from '../src/sdk/draw-stats'
import { gltf } from '../src/sdk/gltf'
import { modelBounds, stage, release } from '../src/sdk/mesh-stage'
import { softwareRenderer } from '../src/sdk/software'

const triangle=(id:string)=>({id,name:id,shade:195,lift:0,
  positions:new Float32Array([0,0,0, .75,0,0, 0,.75,0])})
function dispose({next,materials}:ReturnType<typeof stage>) {
  next.forEach(release)
  materials.dispose()
}

test('500 glTF placements preserve tray paths, count and independent picks',async()=>{
  const {file,files}=assemblyFixture(100000)
  const companions=[{name:files[0].name,bytes:await files[0].arrayBuffer()}]
  const parts=await gltf(await file.arrayBuffer(),file.name,1,companions)
  assert.equal(new Set(parts.map(p=>p.id)).size,500)
  assert.equal(new Set(parts.map(p=>p.groups?.[0].id)).size,20)
  assert.equal(parts.reduce((n,p)=>n+p.positions.length/9,0),100000)
  const pair=[parts[0],parts[1]]
  const cpu=stage(pair,false),gpu=stage(pair)
  try {
    assert.ok(!cpu.next[0].geometry.hasAttribute('normal'))
    assert.ok(gpu.next[0].geometry.hasAttribute('normal'))
    for (const i of [0,1]) {
      const ray=new Raycaster(new Vector3((i-12)*.044+.013,9.5*.044,1),new Vector3(0,0,-1))
      const [a]=ray.intersectObjects(cpu.next),[b]=ray.intersectObjects(gpu.next)
      assert.equal(a.object.name,pair[i].id)
      assert.equal(a.faceIndex,b.faceIndex)
      assert.ok(a.point.equals(b.point))
    }
  } finally { dispose(cpu); dispose(gpu) }
  const model=JSON.parse(await file.text())
  model.nodes[20].translation[0]=1e40
  await assert.rejects(gltf(new TextEncoder().encode(JSON.stringify(model)).buffer,file.name,1,companions),/Non-finite glTF geometry/)
})

test('bounds use the cache at rest and retain exact rotated and hidden extents',()=>{
  const s=stage([triangle('a'),triangle('b')],false)
  const [a,b]=s.next
  try {
    assert.deepEqual(modelBounds(s.next),s.bounds)
    a.position.x=-4
    a.scale.y=3
    b.position.y=7
    b.rotation.z=Math.PI/4
    const exact=new Box3().expandByObject(a,true).expandByObject(b,true)
    assert.deepEqual(modelBounds(s.next),exact)
    b.visible=false
    assert.deepEqual(modelBounds(s.next,'b'),new Box3().expandByObject(b,true))
    const expected=new Box3().expandByObject(a,true)
    a.getVertexPosition=()=>assert.fail('scanned cached geometry')
    assert.deepEqual(modelBounds(s.next),expected)
    a.visible=false
    assert.ok(modelBounds(s.next).isEmpty())
  } finally { dispose(s) }
})

test('report bounds the sample window, excludes idle time and counts shared buffers once',()=>{
  const uv=new Float32Array(6)
  const s=stage([{...triangle('a'),uv,surfaceUV:uv}],false)
  try {
    const meter=new DrawMeter()
    meter.reset(5)
    for (let i=1;i<=62;i++) meter.record(i*100,i*101)
    assert.deepEqual(meter.snapshot(s.next),{samples:60,firstDrawMs:96,medianMs:32.5,p95Ms:59,vertexBytes:60})
    s.next[0].geometry.setAttribute('kmEdge',new BufferAttribute(new Uint8Array(3),1))
    meter.reset(1000)
    assert.deepEqual(meter.snapshot(s.next),{samples:0,firstDrawMs:undefined,medianMs:undefined,p95Ms:undefined,vertexBytes:63})
  } finally { dispose(s) }
})

test('CPU skips offscreen and cut parts without changing pixels at view and section boundaries',()=>{
  const s=stage(['outside','cut','edge','slice'].map(triangle),false)
  const [outside,cut,edge,slice]=s.next
  outside.position.x=4
  cut.position.x=-.9
  edge.position.x=.75
  slice.position.x=-.2
  slice.rotation.z=.2
  const scene=new Scene()
  scene.add(...s.next)
  const camera=new OrthographicCamera(-1,1,1,-1,.1,10)
  camera.position.z=3
  let pixels=new Uint8ClampedArray(0)
  const renderer=softwareRenderer({getContext:()=>({
    createImageData:(width:number,height:number)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData:(image:ImageData)=>{pixels=image.data.slice()},
  })} as unknown as HTMLCanvasElement)
  const prior=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio')
  try {
    Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1})
    renderer.setSize(64,64)
    renderer.clippingPlanes=[new Plane(new Vector3(1,0,0),0)]
    for (const m of s.next) m.frustumCulled=false
    renderer.render(scene,camera)
    const expected=pixels
    assert.ok(expected.some(v=>v))
    for (const m of s.next) m.frustumCulled=true
    for (const m of [cut,outside]) m.geometry.getAttribute('position').getX=()=>assert.fail('read culled vertices')
    renderer.render(scene,camera)
    assert.deepEqual(pixels,expected)
  } finally {
    if (prior) Object.defineProperty(globalThis,'devicePixelRatio',prior)
    else Reflect.deleteProperty(globalThis,'devicePixelRatio')
    dispose(s)
    renderer.dispose()
  }
})
