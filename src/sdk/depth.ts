/// <reference types="webxr" />
import {cloud,type Survey} from './survey'
import {DepthMonitor,type DepthReport} from './scan-health'
export type {DepthReport} from './scan-health'
import {ScanReadiness} from './scan-readiness'
export type DepthProvider=(root:HTMLElement,signal:AbortSignal)=>Promise<XRSession>
export async function supported(){
 try{return !!await navigator.xr?.isSessionSupported('immersive-ar')}catch{return false}
}
export async function trackDepth(open:DepthProvider,root:HTMLElement,signal:AbortSignal,
 update:(s:Survey|undefined)=>void,status:(s:string)=>void,diagnose?:(report:DepthReport)=>void){
 signal.throwIfAborted()
 const session=await open(root,signal)
 if(signal.aborted){await session.end();return}
 let worker:Worker|undefined,closed=false,pending=false,last=-Infinity,frames=0
 const readiness=new ScanReadiness(),monitor=new DepthMonitor()
 let sentAt=0,watchdog:ReturnType<typeof setTimeout>|undefined
 let expiry:ReturnType<typeof setTimeout>|undefined
 function pause(text:string){
  clearTimeout(expiry)
  monitor.pause();readiness.reset();update(undefined);status(text)
 }
 function receive(data:Survey|null){
  if(closed||!pending)return
  clearTimeout(watchdog);pending=false
  if(!data)return
  const elapsed=performance.now()-sentAt
  if(data.frames!==frames||elapsed>3500){pause('Depth delayed · Hold still for new readings');return}
  clearTimeout(expiry)
  const value=readiness.accept(data)
  diagnose?.(monitor.record(value,elapsed))
  update(value)
  if(frames<1200)expiry=setTimeout(()=>pause('Depth paused · Resume scanning or start over'),3500)
 }
 const done=()=>{if(closed)return;closed=true;clearTimeout(watchdog);clearTimeout(expiry);worker?.terminate();signal.removeEventListener('abort',end)}
 const end=()=>{if(!closed){done();void session.end().catch(()=>{})}}
 signal.addEventListener('abort',end,{once:true})
 const finished=new Promise<void>((resolve,reject)=>{
  session.addEventListener('end',()=>{done();resolve()},{once:true})
  const fail=()=>{reject(Error('Depth tracking interrupted. Start a new scan.'));end()}
  session.addEventListener('visibilitychange',()=>{if(session.visibilityState==='hidden')fail()})
  const gl=document.createElement('canvas').getContext('webgl2',{xrCompatible:true,alpha:true})
  if(!gl||!session.domOverlayState||session.depthUsage!=='cpu-optimized'){fail();return}
  const layer=new XRWebGLLayer(session,gl,{alpha:true})
  session.updateRenderState({baseLayer:layer})
  session.requestReferenceSpace('local').then(space=>{
   if(closed)return
   space.addEventListener('reset',fail)
   worker=new Worker(new URL('./survey.worker.ts',import.meta.url))
   worker.onerror=worker.onmessageerror=fail
   worker.onmessage=({data})=>receive(data)
   function frame(time:number,f:XRFrame){
    if(closed||!gl||!worker)return
    try{
     session.requestAnimationFrame(frame)
     gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer)
     gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
     if(pending||time-last<125)return
     last=time
     if(frames>=1200){status('Scan limit reached · Review or start over');return}
     const pose=f.getViewerPose(space),view=pose?.views[0]
     if(!view||pose?.emulatedPosition){pause('Tracking paused · Return to a well-lit surface');return}
     const depth=f.getDepthInformation(view)
     if(!depth){pause('Waiting for depth · Move sideways slowly');return}
     const packet=cloud(view.projectionMatrix,view.transform.matrix,(u,v)=>depth.getDepthInMeters(u,v))
     if(packet.length<90){pause('Too little depth · Move closer');return}
     frames++
     status('Move slowly · Sweep the floor, walls, furniture and ceiling')
     pending=true;sentAt=performance.now()
     watchdog=setTimeout(fail,5000)
     worker.postMessage(packet,[packet.buffer])
    }catch{fail()}
   }
   session.requestAnimationFrame(frame)
  }).catch(fail)
 })
 try{await finished}finally{end()}
}

// Central patch median across a short live sweep. No frame is retained.
export function tone(pixels:Uint8ClampedArray){
 const rgb=[0,1,2].map(channel=>{
  const values=pixels.filter((_,i)=>i%4===channel).sort()
  return values[Math.floor(values.length/2)]
 })
 if(Math.max(...rgb)<24||Math.min(...rgb)>247||!pixels.length)return
 return '#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join('')
}
