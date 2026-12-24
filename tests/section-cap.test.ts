import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Mesh, MeshBasicMaterial,
  OrthographicCamera, Plane, Scene, ShaderLib, Vector3 } from 'three'
import { sectionCap } from '../src/sdk/section-cap'
import { SectionLayer } from '../src/sdk/section-layer'
import { softwareRenderer } from '../src/sdk/software'
import type { CapReport } from '../src/sdk/contracts'
import { sample } from '../src/sdk/sample'

function positions(geometry:BufferGeometry) {
  const expanded=geometry.toNonIndexed()
  const p=expanded.getAttribute('position').array as Float32Array
  geometry.dispose()
  expanded.dispose()
  return p
}
function box(size:number) { return positions(new BoxGeometry(size,size,size)) }
function area(p:Float32Array) {
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  let sum=0
  for(let i=0;i<p.length;i+=9) {
    a.fromArray(p,i)
    b.fromArray(p,i+3).sub(a)
    c.fromArray(p,i+6).sub(a)
    sum+=b.cross(c).length()/2
  }
  return sum
}

test('closed box cuts preserve axis, metre coordinates, source and section area at different scales',()=>{
  for (const scale of [1e-5,1,100]) {
    const p=positions(new BoxGeometry(2*scale,3*scale,4*scale))
    const before=p.slice()
    for(const axis of [0,1,2]) {
      const offset=scale*.375
      const result=sectionCap(p,axis,offset)
      assert.equal(result.status,'filled')
      assert.ok(Math.abs(area(result.positions)/scale**2-[12,8,6][axis])<1e-5)
      assert.ok(result.positions.every((n,i)=>i%3!==axis || n===Math.fround(offset)))
    }
    assert.deepEqual(p,before)
  }
})

test('nested loops preserve voids, solid islands and disjoint components',()=>{
  const other=positions(new BoxGeometry(2,2,2).translate(7,0,0))
  const p=new Float32Array([...box(8),...box(4),...box(2),...other])
  const result=sectionCap(p,2,0)
  assert.equal(result.status,'filled')
  assert.ok(Math.abs(area(result.positions)-(64-16+4+4))<1e-4)
})

test('open tube, non-manifold faces, tangent planes and exhausted budgets cannot create false caps',()=>{
  const p=box(2)
  const tube=positions(new CylinderGeometry(1,1,2,32,1,true))
  assert.equal(sectionCap(tube,1,0).status,'open')
  assert.equal(sectionCap(new Float32Array([...p,...p.slice(0,9)]),0,0).status,'open')
  for(const offset of [-2,-1,1,2]) assert.equal(sectionCap(p,0,offset).status,'empty')
  assert.equal(sectionCap(p,0,0,1).status,'limit')
  assert.throws(()=>sectionCap(p,3,0))
  assert.throws(()=>sectionCap(new Float32Array([NaN,...p.slice(1)]),0,0))
})

test('assembly centre plane caps five occurrences and misses the fasteners',()=>{
  assert.deepEqual(sample().map(part=>sectionCap(part.positions,0,0).status),
    ['filled','filled','filled','filled','empty','filled'])
})

test('superseded cuts cannot attach stale geometry, style changes reuse caps and disposal releases them',async()=>{
  const scene=new Scene()
  const g=new BufferGeometry().setAttribute('position',new BufferAttribute(box(2),3))
  const source=new Mesh(g,new MeshBasicMaterial())
  source.name='body'
  const workers:Worker[]=[]
  let stopped=0
  const reports:CapReport[]=[]
  const layer=new SectionLayer(scene,()=>{},()=>{
    const w={postMessage(){},terminate(){stopped++}} as unknown as Worker
    workers.push(w)
    return w
  },s=>reports.push(s))
  const wait=()=>new Promise(resolve=>setTimeout(resolve,110))
  layer.set([source],0,0,'hatch')
  await wait()
  layer.set([source],2,0,'solid')
  workers[0].onmessage!({data:sectionCap(box(2),0,0)} as MessageEvent)
  assert.equal(scene.children.length,0)
  await wait()
  workers[1].onmessage!({data:sectionCap(box(2),2,0)} as MessageEvent)
  layer.sync('',false,1,false)
  assert.equal(stopped,2)
  assert.equal(reports.at(-1)?.filled,1)
  source.position.x=1
  layer.sync('',false,1,false)
  assert.deepEqual(reports.at(-1)?.issues,[{id:'body',reason:'Transformed occurrence'}])
  source.position.x=0
  layer.sync('',false,1,false)
  assert.equal(reports.at(-1)?.issues,undefined)
  const cap=scene.children[0] as Mesh<BufferGeometry,MeshBasicMaterial>
  assert.ok(cap)
  const shader={...ShaderLib.basic,uniforms:{}} as Parameters<typeof cap.material.onBeforeCompile>[0]
  cap.material.onBeforeCompile(shader,{} as Parameters<typeof cap.material.onBeforeCompile>[1])
  assert.doesNotMatch(shader.fragmentShader,/#include <clipping_planes_fragment>/)
  assert.equal(shader.uniforms.capPattern.value,0)
  layer.set([source],2,0,'cross')
  layer.sync('body',true,2,false)
  assert.equal(shader.uniforms.capPattern.value,2)
  assert.equal(shader.uniforms.capScale.value,2)
  assert.equal(scene.children[0],cap)
  source.visible=false
  layer.sync('',true,1,false)
  assert.equal(cap.visible,false)
  source.visible=true
  layer.sync('',false,1,true)
  assert.equal(cap.visible,false)
  layer.sync('',false,1,false)
  assert.equal(cap.visible,true)
  let disposed=0
  cap.geometry.addEventListener('dispose',()=>disposed++)
  cap.material.addEventListener('dispose',()=>disposed++)
  layer.clear()
  assert.equal(disposed,2)
  assert.equal(scene.children.length,0)
  assert.equal(workers.length,2)
  g.dispose()
  source.material.dispose()
})

test('CPU clips the original model while solid, hatch and cross-hatch leave the bore clear',async()=>{
  const scene=new Scene()
  const p=new Float32Array([...box(2),...box(1)])
  const source=new Mesh(new BufferGeometry().setAttribute('position',new BufferAttribute(p,3)),new MeshBasicMaterial())
  const camera=new OrthographicCamera(-1,1,1,-1,.1,10)
  camera.position.z=3
  let finish:()=>void
  const ready=new Promise<void>(r=>finish=r)
  const worker={terminate(){},postMessage(){queueMicrotask(()=>worker.onmessage!({data:sectionCap(p,2,0)} as MessageEvent))}} as unknown as Worker
  const layer=new SectionLayer(scene,()=>finish(),()=>worker)
  layer.set([source],2,0,'solid')
  await ready
  let pixels:Uint8ClampedArray
  const renderer=softwareRenderer({getContext:()=>({
    createImageData:(width:number,height:number)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData:(image:ImageData)=>{pixels=image.data},
  })} as unknown as HTMLCanvasElement)
  const prior=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio')
  try {
    Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1})
    renderer.setSize(64,64)
    renderer.clippingPlanes=[new Plane(new Vector3(0,0,-1),0)]
    const counts=['solid','hatch','cross'].map(fill=>{
      layer.set([source],2,0,fill as 'solid'|'hatch'|'cross')
      layer.sync('',false,1,false)
      renderer.render(scene,camera)
      assert.equal(pixels[4*(32*64+32)+3],0)
      assert.equal(pixels[4*(32*64+5)+3],255)
      return pixels.filter((v,i)=>i%4===0 && v>0 && v<160).length
    })
    assert.equal(counts[0],0)
    assert.ok(counts[1]>0 && counts[2]>counts[1])
  } finally {
    if (prior) Object.defineProperty(globalThis,'devicePixelRatio',prior)
    else Reflect.deleteProperty(globalThis,'devicePixelRatio')
    layer.clear()
    renderer.dispose()
    source.geometry.dispose()
    source.material.dispose()
  }
})
