import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferAttribute, Matrix4, OrthographicCamera, Plane, Ray, Scene, Vector3 } from 'three'
import { makeStitchCloth } from '../src/sdk/stitch-cloth'
import type { Part } from '../src/sdk/document'
import { tileMM } from '../src/sdk/stitch-weave'
import { applyClipFrame } from '../src/sdk/clip-display'
import { stage, release } from '../src/sdk/mesh-stage'
import { softwareRenderer } from '../src/sdk/software'
import { plain } from '../src/sdk/opaque'

const a=-1.39, b=2.108
function near(v:number,w:number,tolerance=.0001) {
  assert.ok(Math.abs(v-w)<tolerance, 'Expected '+w+', got '+v)
}
function range(parts:Part[],axis:number) {
  let lo=Infinity,hi=-Infinity
  for (const {positions:p} of parts) for (let i=axis;i<p.length;i+=3) {
    lo=Math.min(lo,p[i]); hi=Math.max(hi,p[i])
  }
  return [lo*1000,hi*1000]
}
// Shoot through the swatch from above using only the displayed triangles.
function surface(parts:Part[],x:number,z:number) {
  const ray=new Ray(new Vector3(x/1000,.1,z/1000),new Vector3(0,-1,0))
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),result=new Vector3()
  let top=-Infinity
  for (const {positions:p} of parts) for (let i=0;i<p.length;i+=9) {
    if (ray.intersectTriangle(a.fromArray(p,i),b.fromArray(p,i+3),c.fromArray(p,i+6),false,result))
      top=Math.max(top,result.y*1000)
  }
  return top
}
function planArea(parts:Part[]) {
  let top=0, bottom=0
  for (const {positions:p} of parts) for (let i=0;i<p.length;i+=9) {
    const area=((p[i+5]-p[i+2])*(p[i+6]-p[i])-(p[i+3]-p[i])*(p[i+8]-p[i+2]))*500000
    if (area>0) top+=area
    else bottom-=area
  }
  near(top,bottom,.002)
  return top
}

test('the cloth is a solid swatch in metres, with stable buffers and localized displacement',()=>{
  const {parts,update}=makeStitchCloth()
  const streams=parts.map(p=>p.positions)
  assert.equal(new Set(parts.map(p=>p.id)).size,parts.length)
  assert.ok(streams.reduce((n,p)=>n+p.length/9,0)<=18000)
  assert.ok(streams.every(p=>p.length%9===0 && p.every(Number.isFinite)))
  near(range(parts,0)[0],-17)
  near(range(parts,0)[1],17)
  near(range(parts,1)[0],-.585)
  near(range(parts,1)[1],0)
  near(range(parts,2)[0],-10)
  near(range(parts,2)[1],58)
  near(planArea(parts),34*68,.002)
  const depth:[number,number]=[.42,.05]
  assert.equal(update(0,depth,0,4.2,.75),true)
  assert.equal(update(0,depth,0,4.2,.75),false)
  near(surface(parts,a,0),-.42)
  near(surface(parts,b,0),-.05)
  near(surface(parts,7,0),0)
  near(range(parts,1)[0],-.42-.75)
  depth[1]=.58
  assert.equal(update(0,depth,0,4.2,.75),true)
  near(surface(parts,b,0),-.58)
  for (let i=0;i<parts.length;i++) assert.equal(streams[i],parts[i].positions)
})

test('independent needle slots open, relax after withdrawal and remain in material coordinates',()=>{
  const {parts,update}=makeStitchCloth()
  update(0,[0,0],0,4.2,.65,[true,false])
  assert.equal(surface(parts,-2.108,0),-Infinity)
  assert.equal(surface(parts,-1.108,0),-Infinity)
  near(surface(parts,b,0),0)
  update(0,[0,0],0,4.2,.65,[true,true])
  assert.equal(surface(parts,b+.55,0),-Infinity)
  near(surface(parts,b+.7,0),0)
  // A 12-sided ellipse has area 6*r1*r2*sin(30°).
  near(planArea(parts),34*68-3*(.91*.51+.62*.62),.002)
  for (let count=1;count<=12;count++) {
    update(count*4.2,[0,0],count,4.2,.65)
    near(planArea(parts),34*68-count*2*3*.28**2,.002)
    assert.equal(surface(parts,a,-count*4.2),-Infinity)
    assert.equal(surface(parts,b,-4.2),-Infinity)
    near(surface(parts,a-.50,-4.2),0)
    near(surface(parts,b,0),0)
  }
  near(range(parts,2)[0],-60.4)
  near(range(parts,2)[1],7.6)
})

test('the inspection cut leaves the original seam and thickness intact, and can be reversed',()=>{
  const {parts,update}=makeStitchCloth()
  update(8.4,[0,0],2,4.2,.78,[true,true],true)
  near(range(parts,2)[1],.95)
  near(range(parts,1)[0],-.78)
  assert.equal(surface(parts,-1.108,0),-Infinity)
  assert.equal(surface(parts,b,-8.4),-Infinity)
  assert.equal(surface(parts,4,1.1),-Infinity)
  near(surface(parts,4,.88),0)
  update(8.4,[0,0],2,4.2,.78)
  near(range(parts,2)[1],49.6)
  near(surface(parts,4,1.1),0)
  assert.throws(()=>update(0,[0,0],13,4.2,.58))
  assert.throws(()=>update(NaN,[0,0],0,4.2,.58))
  assert.throws(()=>update(0,[0,Infinity],0,4.2,.58))
  assert.throws(()=>update(0,[0,0],0,4.2,0))
  near(range(parts,2)[1],49.6)
})

test('a lifting needle can raise the nearby fabric independently of the descending one',()=>{
  const {parts,update}=makeStitchCloth()
  update(0,[-.27,.34],0,4.2,.585)
  near(surface(parts,a,0),.27)
  near(surface(parts,b,0),-.34)
  near(surface(parts,9,0),0)
  assert.throws(()=>update(0,[-11,0],0,4.2,.585))
})

test('the twill stays fixed to the material as cloth passes the cut and a new bore opens',()=>{
  const {parts,update}=makeStitchCloth()
  const [top,back,bore,edge]=parts
  const uv=top.uv!,rest=uv.slice()
  const image=top.appearance!.map!.image
  assert.notEqual(image,back.appearance!.map!.image)
  assert.equal(bore.appearance!.map,edge.appearance!.map)
  assert.ok(image.data.every((v,i)=>i%4!==3 || v===255))
  assert.ok(new Set(image.data).size>64)
  for(const p of parts) assert.equal(p.uv?.length,p.positions.length*2/3)
  update(2.3,[.32,-.1],0,4.2,.585)
  assert.equal(top.uv,uv)
  for(let i=0;i<uv.length;i++) near(uv[i],rest[i])
  update(8.4,[.32,-.1],2,4.2,.585,[true,false],true)
  for(const p of [top,back]) {
    for(let i=0,j=0;i<p.positions.length;i+=3,j+=2) {
      near(p.uv![j]*tileMM,p.positions[i]*1000)
      near(p.uv![j+1]*tileMM,p.positions[i+2]*1000+8.4)
    }
  }
  assert.notDeepEqual(uv,rest)
  update(0,[0,0],0,4.2,.585)
  assert.deepEqual(uv,rest)
})

test('the GPU receives changes to generated UVs only on request and reuses the geometry',()=>{
  const {parts,update}=makeStitchCloth(),built=stage(parts)
  try {
    const matrix=new Matrix4().elements
    const poses=parts.map(part=>({part,matrix,deformed:true,uvChanged:false}))
    const uv=built.next[0].geometry.getAttribute('uv')
    assert.ok(uv instanceof BufferAttribute)
    assert.equal(uv.array,parts[0].uv)
    applyClipFrame(built.next,poses,true)
    assert.equal(uv.version,0)
    update(0,[.12,.18],0,4.2,.585,[true,true],true)
    for(const p of poses) p.uvChanged=true
    applyClipFrame(built.next,poses,true)
    assert.equal(uv.version,1)
    assert.ok(built.next.every(m=>m.material.map))
    assert.equal(built.next[2].material.map,built.next[3].material.map)
  } finally {
    built.next.forEach(release)
    built.materials.dispose()
  }
})

test('the tiled CPU pass matches the general texture rasterizer on both sides and at the cut',()=>{
  const {parts,update}=makeStitchCloth(),built=stage(parts,false)
  let pixels:Uint8ClampedArray=new Uint8ClampedArray()
  const renderer=softwareRenderer({getContext:()=>({
    createImageData:(width:number,height:number)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData:(im:ImageData)=>{pixels=im.data.slice()},
  })} as unknown as HTMLCanvasElement)
  const prior=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio')
  try {
    Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1})
    renderer.setSize(196,162)
    const scene=new Scene(),camera=new OrthographicCamera(-.011,.011,.009,-.009,.001,1)
    const matrix=new Matrix4(),poses=parts.map(part=>({part,matrix:matrix.elements,deformed:true,uvChanged:true}))
    scene.add(...built.next)
    for(let i=0;i<4;i++) {
      const {uv,appearance}=parts[i]
      assert.equal(plain(built.next[i].geometry.getAttribute('position'),matrix,null,null,null,0,
        appearance?.map,null,uv),i<2)
    }
    for(const y of [.035,.2,-.09]) {
      update(11.1,[.25,-.05],3,4.2,.585,[true,false],y>0)
      applyClipFrame(built.next,poses,false)
      camera.position.set(.053,y,.1)
      camera.lookAt(0,0,0)
      camera.updateMatrixWorld()
      renderer.clippingPlanes=[]
      renderer.render(scene,camera)
      const fast=pixels
      assert.ok(fast.some(c=>c))
      renderer.clippingPlanes=[new Plane(new Vector3(1,0,0),1e4)]
      renderer.render(scene,camera)
      assert.deepEqual(pixels,fast)
    }
  } finally {
    if(prior)Object.defineProperty(globalThis,'devicePixelRatio',prior)
    else Reflect.deleteProperty(globalThis,'devicePixelRatio')
    renderer.dispose()
    built.next.forEach(release)
    built.materials.dispose()
  }
})
