import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferAttribute,Matrix4,OrthographicCamera,Plane,Scene,Vector3} from 'three'
import {plain} from '../src/sdk/opaque'
import {softwareRenderer} from '../src/sdk/software'
import {stage,release} from '../src/sdk/mesh-stage'
import {assemblyFixture} from '../src/sdk/assembly-fixture'
import {gltf} from '../src/sdk/gltf'
import type {Part} from '../src/sdk/document'

function compare(parts:Part[],steps:number){
 const built=stage(parts,false)
 const scene=new Scene(),camera=new OrthographicCamera(-.8,.8,.6,-.6,.05,4)
 scene.add(...built.next)
 let pixels:Uint8ClampedArray=new Uint8ClampedArray()
 const renderer=softwareRenderer({getContext:()=>({
   createImageData:(width:number,height:number)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
   putImageData:(im:ImageData)=>{pixels=im.data.slice()},
 })} as unknown as HTMLCanvasElement)
 const prior=Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio')
 try{
  Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1})
  renderer.setSize(197,151)
  for(let i=0;i<steps;i++){
   camera.position.set(.6*Math.sin(i*.35),.4*Math.sin(i*.46),2)
   camera.lookAt(0,0,0)
   built.next[0].scale.x=i%2?-1:1
   built.next[0].rotation.y=.1*i
   renderer.clippingPlanes=[]
   renderer.render(scene,camera)
   const fast=pixels
   assert.ok(fast.some(v=>v))
   // This remote plane selects the existing full renderer without cutting a pixel.
   renderer.clippingPlanes=[new Plane(new Vector3(1,0,0),1e4)]
   renderer.render(scene,camera)
   assert.deepEqual(fast,pixels)
  }
 }finally{
  built.next.forEach(release);built.materials.dispose();renderer.dispose()
  if(prior)Object.defineProperty(globalThis,'devicePixelRatio',prior)
  else Reflect.deleteProperty(globalThis,'devicePixelRatio')
 }
}
test('opaque pass matches the general renderer for narrow subpixel facets on 500 parts',async()=>{
 const {file,files}=assemblyFixture(100000)
 const parts=await gltf(await file.arrayBuffer(),file.name,1,[{name:files[0].name,bytes:await files[0].arrayBuffer()}])
 compare(parts,5)
})
test('full frame agreement under overlap, reversal, degenerate edges, viewport and depth clipping',()=>{
 let seed=209
 const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5)
 const parts=Array.from({length:8},(_,i)=>{
  const positions=Float32Array.from({length:9*12},(_,k)=>k<9?0:roll()*(k%3===2?6:2))
  return {id:String(i),name:String(i),positions,shade:0x25476b+i*0x10203,lift:0}
 })
 compare(parts,12)
})
test('mapped, clipped, transparent and nonstandard attributes keep the general path',()=>{
 const attr=new BufferAttribute(new Float32Array(9),3),m=new Matrix4()
 const eligible=()=>plain(attr,m,null,null,null,0,null,null)
 assert.ok(eligible())
 for(let i=0;i<6;i++){
  const modes=[0,0,0,0,0,0];modes[i]=1
  assert.equal(plain(attr,m,modes[0],modes[1],modes[2],modes[3],modes[4],modes[5]),false)
 }
 attr.normalized=true;assert.equal(eligible(),false)
 attr.normalized=false;m.elements[7]=.05;assert.equal(eligible(),false)
})
