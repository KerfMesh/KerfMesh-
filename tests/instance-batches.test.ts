import {strict as assert} from 'node:assert'
import test from 'node:test'
import {InstancedMesh, Matrix4, Mesh, OrthographicCamera, Raycaster, Scene, Vector3} from 'three'
import {assemblyFixture} from '../src/sdk/assembly-fixture'
import {conveyorFiles} from '../src/sdk/conveyor'
import {gltf,readScene} from '../src/sdk/gltf'
import {inspectionLayer} from '../src/sdk/instance-batches'
import {anchorAt,reading} from '../src/sdk/inspection'
import {modelBounds,release,stage} from '../src/sdk/mesh-stage'
import {DrawMeter} from '../src/sdk/draw-stats'

async function example() {
  const {file,files}=assemblyFixture(100000)
  return gltf(await file.arrayBuffer(),file.name,1,[{name:files[0].name,bytes:await files[0].arrayBuffer()}])
}
function dispose(s:ReturnType<typeof stage>) {
  s.batches?.dispose()
  s.next.forEach(release)
  s.materials.dispose()
}

test('one WebGL batch after worker transfer, full-resolution world-space picks still measure 44 mm',async()=>{
  const decoded=await example()
  const parts=structuredClone(decoded,{transfer:decoded.map(p=>p.positions.buffer)})
  assert.ok(parts.every(p=>p.repeat?.base===parts[0].positions))
  const s=stage(parts,true,true),cpu=stage(parts,false)
  const scene=new Scene()
  try {
    s.batches!.attach(scene)
    assert.equal(scene.children.length,1)
    const batch=scene.children[0] as InstancedMesh
    assert.ok(batch.isInstancedMesh)
    assert.equal(batch.count,500)
    assert.equal(batch.geometry,s.next[0].geometry)
    assert.equal(new DrawMeter().snapshot(s.next).vertexBytes,3607200)
    assert.equal(cpu.batches,undefined)
    assert.deepEqual(modelBounds(s.next),modelBounds(cpu.next))
    const anchors=[0,1].map(i=>{
      const ray=new Raycaster(new Vector3((i-12)*.044+.013,9.5*.044,1),new Vector3(0,0,-1))
      ray.layers.enable(inspectionLayer)
      const [hit]=ray.intersectObjects<Mesh>(s.next),[ref]=ray.intersectObjects(cpu.next)
      assert.equal(hit.object.name,parts[i].id)
      assert.equal(hit.faceIndex,ref.faceIndex)
      assert.ok(hit.point.equals(ref.point))
      return anchorAt(hit,'surface')!
    })
    assert.ok(Math.abs(reading(anchors,new OrthographicCamera()).mm!-44)<.0001)
  } finally {dispose(s);dispose(cpu)}
})

test('selection, hidden source, isolated last part, empty, fallback and restore update batches and release once',async()=>{
  const s=stage(await example(),true,true)
  const scene=new Scene(), b=s.batches!
  b.attach(scene)
  const draw=scene.children[0] as InstancedMesh
  let disposed=0
  draw.addEventListener('dispose',()=>disposed++)
  try {
    b.sync(true,s.next[0].name)
    assert.equal(draw.count,499)
    assert.equal(draw.material,s.next[1].material)
    assert.ok(s.next[0].layers.isEnabled(0))
    assert.equal(s.next.filter(m=>m.layers.isEnabled(0)).length,1)
    for (const mesh of s.next) mesh.visible=false
    const last=s.next[499]
    last.visible=true
    b.sync(true,'')
    assert.equal(draw.count,1)
    assert.equal(draw.material,last.material)
    const matrix=new Matrix4()
    draw.getMatrixAt(0,matrix)
    assert.deepEqual(matrix.elements.slice(12,15),last.userData.repeat.offset)
    assert.ok(draw.boundingSphere!.containsPoint(last.geometry.boundingBox!.getCenter(new Vector3())))
    last.visible=false
    b.sync(true,'')
    assert.equal(draw.visible,false)
    assert.equal(b.draws,0)
    for (const m of s.next) m.visible=true
    b.sync(false,'')
    assert.equal(b.instances,0)
    assert.ok(s.next.every(m=>m.layers.isEnabled(0) && m.geometry.hasAttribute('normal')))
    b.sync(true,'')
    assert.equal(draw.count,500)
    assert.ok(draw.visible)
    b.dispose()
    assert.equal(scene.children.length,0)
  } finally {dispose(s)}
  assert.equal(disposed,1)
})

async function custom(nodes:object[],alphaMode='OPAQUE') {
  const positions=new Float32Array([0,0,0,.1,0,0,0,.1,0])
  const model={asset:{version:'2.0'},scenes:[{nodes:nodes.map((_,i)=>i)}],
    nodes:nodes.map(node=>({mesh:0,...node})),
    meshes:[{primitives:[{attributes:{POSITION:0},material:0}]}],materials:[{alphaMode}],
    buffers:[{uri:'p.bin',byteLength:36}],bufferViews:[{buffer:0,byteLength:36}],
    accessors:[{bufferView:0,count:3,componentType:5126,type:'VEC3'}]}
  return gltf(new TextEncoder().encode(JSON.stringify(model)).buffer,'a.gltf',1,[{name:'p.bin',bytes:positions.buffer}])
}

test('identical linear transforms group independently and different winding never shares',async()=>{
  const scale=[-1,1,1],translation=[0,0,.4]
  const parts=await custom([{},{scale},{translation},{scale,translation},{scale:[2,2,2]}])
  const s=stage(parts,true,true)
  try {
    assert.equal(s.batches!.draws,2)
    assert.equal(s.batches!.instances,4)
    assert.equal(parts[2].repeat?.base,parts[0].positions)
    assert.equal(parts[3].repeat?.base,parts[1].positions)
    assert.ok(!parts[4].repeat)
    assert.ok(s.next[4].geometry.hasAttribute('normal'))
  } finally {dispose(s)}
})

test('precision loss, transparent draws and a missing base all fall back safely',async()=>{
  for (const parts of [await custom([{translation:[1e7,0,0]},{}]),
    await custom([{}, {translation:[0,0,.25]}],'BLEND')]) {
    assert.ok(parts.every(p=>!p.repeat))
  }
  const [,second]=await custom([{}, {translation:[0,0,.25]}])
  const s=stage([second],true,true)
  try {
    assert.equal(s.batches!.instances,0)
    assert.ok(s.next[0].geometry.hasAttribute('normal'))
  } finally {dispose(s)}
})

test('batched triangle at the far corner agrees with its independent inspection mesh',async()=>{
  const parts=await example()
  const s=stage(parts,true,true), scene=new Scene()
  try {
    s.batches!.attach(scene)
    const draw=scene.children[0] as InstancedMesh
    const last=s.next[499]
    const p=last.geometry.getAttribute('position')
    const center=new Vector3()
    for (let i=0;i<3;i++) center.add(new Vector3().fromBufferAttribute(p,i))
    center.divideScalar(3).z=1
    const ray=new Raycaster(center,new Vector3(0,0,-1))
    ray.layers.enable(inspectionLayer)
    const [original]=ray.intersectObject(last)
    const [copy]=ray.intersectObject(draw)
    assert.equal(copy.instanceId,499)
    assert.equal(copy.faceIndex,original.faceIndex)
    assert.ok(copy.point.distanceTo(original.point)<1e-6)
  } finally {dispose(s)}
})

test('a guarded conveyor groups repeated sizes and UVs without batching transparent panels',async()=>{
  const {file,files}=conveyorFiles(true,true)
  const bins=await Promise.all(files.map(async f=>({name:f.name,bytes:await f.arrayBuffer()})))
  const parts=await readScene(JSON.parse(await file.text()),bins,undefined,
    async()=>({width:1,height:64,data:new Uint8Array(256)}))
  const rollers=parts.filter(p=>p.name.startsWith('Roller '))
  assert.equal(rollers.length,9)
  assert.ok(rollers[0].uv)
  assert.ok(rollers.every(p=>p.uv===rollers[0].uv))
  const glass=parts.filter(p=>p.appearance?.surface?.alphaMode==='BLEND')
  assert.equal(glass.length,3)
  assert.ok(glass.every(p=>!p.repeat))
  const s=stage(parts,true,true)
  try {
    assert.equal(s.batches!.draws,5)
    assert.equal(s.batches!.instances,23)
    assert.deepEqual(s.next.filter(m=>m.layers.isEnabled(0)).map(m=>m.name),glass.map(p=>p.id))
  } finally {dispose(s)}
})
