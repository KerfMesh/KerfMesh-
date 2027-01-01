import test from 'node:test'
import assert from 'node:assert/strict'
import {mayFallback,openCamera,placementMode,previewVideo} from '../src/sdk/capture'
import {cameraModel,cameraDraft} from '../src/addins/interior/camera-model'
import {sample,validate,change,make,emptyRoom,serialize,decode} from '../src/addins/interior/design'
import {Journal} from '../src/sdk/space'
import {orbit} from '../src/sdk/spatial'
import {scene} from '../src/addins/duct/solid'
import {spec,straight,type V} from '../src/addins/duct/model'

test('missing service, unsupported AR and failed probes all select manual placement',async()=>{
 let calls=0
 assert.equal(await placementMode(false,async()=>{calls++;return true}),'manual')
 assert.equal(calls,0)
 assert.equal(await placementMode(true,async()=>false),'manual')
 assert.equal(await placementMode(true,async()=>{throw Error()}),'manual')
 assert.equal(await placementMode(true,async()=>true),'tracked')
 assert.equal(mayFallback(new DOMException('','NotSupportedError')),true)
 for(const name of ['NotAllowedError','SecurityError','AbortError'])
  assert.equal(mayFallback(new DOMException('',name)),false)
})
function fixture(){
 let stops=0,plays=0
 const track=Object.assign(new EventTarget(),{readyState:'live',stop:()=>stops++})
 const stream={getVideoTracks:()=>[track],getTracks:()=>[track]} as unknown as MediaStream
 const media={getUserMedia:async (c:MediaStreamConstraints)=>{
  assert.equal(c.audio,false);assert.deepEqual((c.video as MediaTrackConstraints).facingMode,{ideal:'environment'})
  return stream
 }} as MediaDevices
 const video={srcObject:null,play:async()=>{plays++}} as unknown as HTMLVideoElement
 return {media,stream,track,video,counts:()=>[stops,plays]}
}
test('rear video plays once, disconnect stops the stream and detaches the preview',async()=>{
 const f=fixture(),ctl=new AbortController()
 await previewVideo(s=>openCamera(s,f.media),f.video,ctl.signal,()=>ctl.abort())
 assert.equal(f.video.srcObject,f.stream)
 f.track.dispatchEvent(new Event('ended'))
 ctl.abort()
 assert.equal(f.video.srcObject,null)
 assert.deepEqual(f.counts(),[1,1])
})
test('late camera permission after switching apps never starts playback',async()=>{
 const f=fixture(),ctl=new AbortController()
 const pending=previewVideo(s=>openCamera(s,f.media),f.video,ctl.signal,()=>{})
 ctl.abort()
 await assert.rejects(pending,{name:'AbortError'})
 assert.equal(f.video.srcObject,null)
 assert.deepEqual(f.counts(),[1,0])
})
test('permission denial never attaches footage',async()=>{
 const f=fixture()
 await assert.rejects(previewVideo(async()=>{throw new DOMException('','NotAllowedError')},f.video,new AbortController().signal,()=>{}),{name:'NotAllowedError'})
 assert.equal(f.video.srcObject,null)
 assert.deepEqual(f.counts(),[0,0])
})
test('room outline edits are staged, preserve furniture and support validated undo',()=>{
 const d=sample(),draft=cameraDraft(d),before=serialize(d)
 assert.throws(()=>draft.edit('room.height',0))
 assert.throws(()=>draft.edit('room.width',NaN))
 assert.throws(()=>draft.edit('tax',1))
 draft.edit('room.width',6.2)
 const shell=cameraModel(draft.model)
 assert.ok(shell.data.length&&shell.data.every(Number.isFinite))
 assert.equal(shell.center[1],d.room.height/2)
 assert.equal(serialize(d),before)
 const j=new Journal(d,validate)
 j.change(v=>change(v,draft.changes))
 assert.equal(j.value.room.width,6.2)
 assert.deepEqual(j.value.parts,d.parts)
 j.move(-1);assert.equal(serialize(j.value),before)
})
test('selected and new pieces use their recipe and measured dimensions, angle and centre',()=>{
 const d=sample()
 for(const p of d.parts){
  const mesh=cameraModel(d,p)
  assert.ok(mesh.data.length>36*7&&mesh.data.every(Number.isFinite))
 }
 emptyRoom(d)
 const p=make('Chair',1,2),draft=cameraDraft(d,p)
 draft.edit(p.id+'.width',.59);draft.edit(p.id+'.rotation',90);draft.edit(p.id+'.x',2)
 assert.equal(d.parts.length,0)
 assert.equal(draft.item!.width,.59)
 assert.equal(draft.item!.rotation,90)
 assert.equal(draft.item!.x,2)
 assert.ok(!draft.item!.observations)
 validate(draft.model)
 const existing=cameraDraft(draft.model,draft.item)
 existing.edit(p.id+'.height',1.1)
 change(draft.model,existing.changes)
 assert.equal(decode(serialize(draft.model)).parts[0].height,1.1)
})
test('linked pieces cannot acquire incompatible dimensions in a placement draft',()=>{
 const d=sample(),p={...d.parts[0],link:crypto.randomUUID()}
 const draft=cameraDraft(d,p)
 assert.throws(()=>draft.edit(p.id+'.height',1))
 draft.edit(p.id+'.x',1.5)
 assert.equal(draft.item!.x,1.5)
})
test('routed duct, round and rectangular sections, canopy and fitting reuse project solids',()=>{
 for(const task of ['Duct run','By length','Hood sheets','Transition']){
  for(const profile of ['Round sheet','Round pipe','Square sheet','Rectangular sheet']){
   const values={...spec.defaults,task,profile,straightLength:3.75} as V
   const doc={id:'test',values},before=JSON.stringify(doc)
   const mesh=scene(doc)
   assert.ok(mesh.data.length&&mesh.data.every(Number.isFinite)&&mesh.radius>0)
   if(task==='By length'){
    assert.equal(mesh.center[0],1.875)
    const before=straight(values),twice=straight({...values,straightLength:7.5})
    assert.equal(twice.sheetM2,2*before.sheetM2)
    assert.equal(twice.route.lengthM,mesh.center[0]*4)
   }
   assert.equal(JSON.stringify(doc),before)
  }
 }
})
test('software camera overlay renders solid pixels with transparent surroundings and responds to rotation',t=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'window')
 Object.defineProperty(globalThis,'window',{configurable:true,value:{devicePixelRatio:1}})
 t.after(()=>{if(original)Object.defineProperty(globalThis,'window',original);else Reflect.deleteProperty(globalThis,'window')})
 let pixels=new Uint8ClampedArray()
 const ctx={
  createImageData:(width:number,height:number)=>({width,height,data:new Uint8ClampedArray(4*width*height)}),
  putImageData:(image:ImageData)=>{pixels=new Uint8ClampedArray(image.data)}
 }
 const canvas={clientWidth:320,clientHeight:240,getContext:(kind:string)=>kind==='2d'?ctx:null} as unknown as HTMLCanvasElement
 const painter=orbit(canvas),d=sample()
 for(const model of [cameraModel(d,d.parts[0]),cameraModel(d),scene({id:'duct',values:spec.defaults}),
   scene({id:'hood',values:{...spec.defaults,task:'Hood sheets'}})]){
  painter.render(model.data,model.center,model.radius,.35,.28,1)
  const first=pixels,opaque=first.filter((n,i)=>i%4===3&&n===255).length
  assert.ok(opaque>50&&opaque<320*240*.9,model.label)
  painter.render(model.data,model.center,model.radius,1.4,-.27,1)
  assert.ok(first.some((n,i)=>pixels[i]!==n))
 }
 painter.dispose()
})

test('software previews reuse same-size buffers and clear colour and depth across poses and resize',t=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'window')
 Object.defineProperty(globalThis,'window',{configurable:true,value:{devicePixelRatio:1}})
 t.after(()=>{if(original)Object.defineProperty(globalThis,'window',original);else Reflect.deleteProperty(globalThis,'window')})
 const images=new Set<ImageData>()
 let pixels=new Uint8ClampedArray()
 const ctx={
  createImageData:(width:number,height:number)=>({width,height,data:new Uint8ClampedArray(4*width*height)}),
  putImageData:(image:ImageData)=>{images.add(image);pixels=image.data.slice()}
 }
 const canvas={clientWidth:320,clientHeight:240,getContext:(kind:string)=>kind==='2d'?ctx:null}
 const painter=orbit(canvas as unknown as HTMLCanvasElement)
 const mesh=scene({id:'duct',values:spec.defaults})
 const draw=(data=mesh.data)=>painter.render(data,mesh.center,mesh.radius,.35,.28,1)
 draw()
 const originalPixels=pixels
 assert.ok(originalPixels.some(Boolean))
 draw(new Float32Array())
 assert.ok(!pixels.some(Boolean))
 draw()
 assert.deepEqual(pixels,originalPixels)
 assert.equal(images.size,1)
 canvas.clientWidth=240;canvas.clientHeight=320
 draw()
 assert.equal(images.size,2)
 assert.ok(pixels.some(Boolean))
 painter.dispose()
})
