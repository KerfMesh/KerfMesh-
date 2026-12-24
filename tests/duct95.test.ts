import test from 'node:test'
import assert from 'node:assert/strict'
import {RunPlacement} from '../src/addins/duct/placement'
import {surface,mounted,bend,canopyMesh,scene} from '../src/addins/duct/solid'
import {canopy,hoodDefaults} from '../src/addins/duct/hood'
import {spec,type V} from '../src/addins/duct/model'
import {crossSection} from '../src/addins/duct/section'
import {openStudy} from '../src/sdk/studies'
import {follow,surfaceHit,type Hit} from '../src/sdk/tracking'
import {add,cross,type Vec} from '../src/sdk/spatial'

const p=crossSection({...spec.defaults,profile:'Rectangular sheet'} as V)
const wall=(x:number,z=0):Hit=>({point:[x,1,z],up:0,normal:[0,0,1]})
const ceiling=(x:number):Hit=>({point:[x,3,0],up:-1,normal:[0,-1,0]})
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
test('rectangular section uses the correct half dimension and surface gap in metres',()=>{
 const w=mounted(surface(wall(0)),surface(wall(3,.02)),p,75)
 close(w.a[2],.225);close(w.b[2],.225);close(w.wide,.2);close(w.high,.3)
 close(w.length,3)
 const c=mounted(surface(ceiling(0)),surface(ceiling(2)),p,75)
 close(c.a[1],2.825);close(c.b[1],2.825);close(c.wide,.3);close(c.high,.2)
 const round=crossSection({...spec.defaults,profile:'Round pipe'} as V)
 close(mounted(surface(ceiling(0)),surface(ceiling(2)),round,0).a[1],2.875)
})
test('marks reject floors, slopes, missing normals, mismatched surfaces and implausible spans',()=>{
 for(const n of [[0,1,0],[1,1,0],[0,0,0],undefined] as (Vec|undefined)[])
  assert.throws(()=>surface({...wall(1),normal:n}))
 for(const h of [wall(.02),wall(19),wall(1,.08),ceiling(1),{...wall(1),normal:[0,0,-1] as Vec}])
  assert.throws(()=>mounted(surface(wall(0)),surface(h),p,75))
})
test('normal points towards the viewer when the device reports the opposite sign',()=>{
 const m=new Float32Array(16);m[5]=1
 const plane={transform:{matrix:m,position:{x:0,y:3,z:0}}} as XRPose
 const h=surfaceHit(plane,{x:0,y:1.5,z:0} as DOMPointReadOnly)
 assert.equal(surface(h).kind,'Ceiling');assert.equal(h.up,1)
})
test('a preview stays independent of placed runs and no-hit frames keep them fixed',()=>{
 const ar=new RunPlacement(p,75)
 ar.receive(wall(0),true,20);assert.equal(ar.mark(380),false)
 ar.receive(wall(0),true,400);assert.equal(ar.mark(410),true)
 ar.receive(wall(2),true,450);assert.ok(ar.mesh.length);assert.equal(ar.total,0)
 ar.receive(undefined,true,500);assert.equal(ar.mesh.length,0);assert.ok(ar.started)
 ar.receive(wall(2),true,540);ar.mark(550)
 const saved=ar.mesh.slice()
 assert.equal(ar.total,2);assert.equal(saved.length,4*6*7)
 ar.receive(undefined,true,600);assert.ok(ar.visible);assert.deepEqual(ar.mesh,saved)
 ar.receive(undefined,false,700);assert.equal(ar.visible,false);assert.equal(ar.mark(701),false)
 ar.undo();assert.equal(ar.total,2)
 ar.receive(ceiling(0),true,800);ar.mark(820);ar.receive(ceiling(3),true,890);ar.mark(900)
 assert.equal(ar.total,5);assert.equal(ar.mesh.length,2*saved.length)
 ar.undo();assert.equal(ar.total,2);assert.deepEqual(ar.mesh,saved)
})
test('3D canopy area agrees with developed sheets, including a cutout through the roof',()=>{
 for(const hoodStyle of ['Wall','Box','Island'])for(const holeMode of ['Rectangle','Round','None']){
  const r=canopy({...hoodDefaults,hoodStyle,holeMode,holeOffset:250,holeFront:-100})
  const mesh=canopyMesh(r).data
  const vertex=(i:number)=>Array.from(mesh.slice(i,i+3)) as Vec
  let area=0
  for(let i=0;i<mesh.length;i+=21){
   const a=vertex(i),b=vertex(i+7),c=vertex(i+14)
   area+=Math.hypot(...cross(add(b,a,-1),add(c,a,-1)))/2
  }
  // The display circle uses a regular 64-gon. The estimator uses the exact circle.
  const error=holeMode==='Round'?(.125**2)*(Math.PI-32*Math.sin(Math.PI/32)):0
  close(area,r.net+error)
 }
})
test('all profile views produce finite 3D triangles without altering the saved study',()=>{
 const d=openStudy(spec)
 for(const task of ['Duct run','By length'])for(const profile of ['Round sheet','Round pipe','Rectangular sheet','Square sheet']){
  Object.assign(d.values,{task,profile})
  const before=structuredClone(d),view=scene(d)
  assert.equal(view.data.length%21,0);assert.ok(view.data.length&&view.data.every(Number.isFinite))
  assert.deepEqual(d,before)
 }
})
test('mock XR draws all posed frames without a hit and clears on lost pose, teardown ends resources',async t=>{
 const ctl=new AbortController(),session=new EventTarget(),space=new EventTarget()
 let frame:XRFrameRequestCallback|undefined
 let disposed=0,cancelled=0,closed=0,cleared=0
 const drawn:number[]=[],updates:boolean[]=[]
 const gl={bindFramebuffer(){},clearColor(){},clear(){cleared++}}
 let done:()=>void
 const ready=new Promise<void>(resolve=>{done=resolve})
 Object.assign(session,{domOverlayState:{},updateRenderState(){},requestReferenceSpace:async()=>space,
  requestHitTestSource:async()=>({cancel(){cancelled++}}),
  requestAnimationFrame:(cb:XRFrameRequestCallback)=>{frame=cb;done();return 1},
  end:async()=>{closed++}})
 const oldDoc=Object.getOwnPropertyDescriptor(globalThis,'document')
 const oldLayer=Object.getOwnPropertyDescriptor(globalThis,'XRWebGLLayer')
 Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>gl})},XRWebGLLayer:class {}})
 t.after(()=>{
  Reflect.deleteProperty(globalThis,'document');Reflect.deleteProperty(globalThis,'XRWebGLLayer')
  if(oldDoc)Object.defineProperty(globalThis,'document',oldDoc)
  if(oldLayer)Object.defineProperty(globalThis,'XRWebGLLayer',oldLayer)
 })
 const work=follow(async()=>session as XRSession,{} as HTMLElement,ctl.signal,
  (h,_project,tracked)=>{assert.equal(h,undefined);updates.push(tracked)},
  ()=>({render:(_layer,views)=>drawn.push(views.length),dispose:()=>{disposed++}}))
 await ready
 const view={transform:{inverse:{matrix:new Float32Array(16)}},projectionMatrix:new Float32Array(16)}
 const tick=(time:number,pose:unknown)=>frame!(time,{getViewerPose:()=>pose,getHitTestResults:()=>[]} as unknown as XRFrame)
 tick(10,{views:[view]});tick(24,{views:[view,view]})
 tick(34,null);tick(48,{views:[view],emulatedPosition:true});tick(65,{views:[view]})
 assert.equal(cleared,5)
 assert.deepEqual(drawn,[1,2,1]);assert.deepEqual(updates,[true,false,false,true])
 ctl.abort();await work
 tick(90,{views:[view]})
 assert.deepEqual([closed,disposed,cancelled,cleared],[1,1,1,5])
})

test('quarter turn has tangent ends and leaves short runs unrounded',()=>{
 const rings=bend([0,0,0],[2,0,0],[2,0,3],.4)
 assert.equal(rings.length,13)
 assert.deepEqual(rings[0].center,[1.5,0,0])
 assert.deepEqual(rings[0].axis,[1,0,0])
 close(rings.at(-1)!.center[2],.5)
 close(rings.at(-1)!.axis[2],1)
 assert.equal(bend([0,0,0],[.1,0,0],[.1,0,3],.4).length,0)
})
