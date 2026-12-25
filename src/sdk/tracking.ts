/// <reference types="webxr" />
import type {Point} from './survey'
export type Hit={point:Point;up:number;normal?:Point;spreadM?:number}
export type Project=(world:Point)=>[number,number]|undefined
export type Tracker=(root:HTMLElement,signal:AbortSignal)=>Promise<XRSession>
export function span(a:Point,b:Point){
 if(![...a,...b].every(Number.isFinite))throw Error('Tracking data is invalid.')
 return Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
}
export function stable(samples:Hit[],now?:Hit){
 if(!now||!now.point.every(Number.isFinite)||!Number.isFinite(now.up)){
  samples.length=0;return
 }
 if(samples.some(s=>span(s.point,now.point)>.04))samples.length=0
 samples.push(now)
 if(samples.length<5)return
 if(samples.length>5)samples.shift()
 const point:Point=[0,0,0]
 for(const sample of samples)for(let i=0;i<3;i++)point[i]+=sample.point[i]/5
 return {point,up:Math.min(...samples.map(s=>s.up))}
}
// Back-left origin, positive X along the back edge. Z points into the room.
export function axes(a:Point,b:Point){
 const width=Math.hypot(b[0]-a[0],b[2]-a[2])
 if(!Number.isFinite(span(a,b))||width<.5||Math.abs(a[1]-b[1])>.08)throw Error('Mark two level floor corners at least 50 cm apart.')
 const c=(b[0]-a[0])/width,s=(b[2]-a[2])/width
 return {width,
   local:([x,y,z]:Point):Point=>[(x-a[0])*c+(z-a[2])*s,y-a[1],(z-a[2])*c-(x-a[0])*s],
   world:([x,y,z]:Point):Point=>[a[0]+x*c-z*s,a[1]+y,a[2]+z*c+x*s]}
}
export function projection(view:ArrayLike<number>,p:ArrayLike<number>):Project{
 return ([x,y,z])=>{
  const row=(i:number)=>view[i]*x+view[4+i]*y+view[8+i]*z+view[12+i]
  const a=row(0),b=row(1),d=row(2)
  if(d>=-.05)return
  const u=(1-(p[0]*a+p[8]*d)/d)/2,v=(1+(p[5]*b+p[9]*d)/d)/2
  if(!Number.isFinite(u+v))return
  return [u,v]
 }
}
function withSpread(samples:Hit[],hit:Hit){
 const mark=stable(samples,hit)
 if(mark)Object.assign(mark,{spreadM:Math.max(...samples.map(s=>span(s.point,mark.point)))})
 return mark
}
export type TrackedLayer={
 render:(layer:XRWebGLLayer,views:readonly XRView[])=>void
 dispose:()=>void
}
export type LayerFactory=(gl:WebGL2RenderingContext)=>TrackedLayer
// XR hit +Y is the surface normal. Orient it toward the current viewer, independently of device convention.
export function surfaceHit(hit:XRPose,eye:DOMPointReadOnly):Hit{
 const {position:p,matrix:m}=hit.transform
 const side=(eye.x-p.x)*m[4]+(eye.y-p.y)*m[5]+(eye.z-p.z)*m[6]<0?-1:1
 return {point:[p.x,p.y,p.z],up:m[5],normal:[side*m[4],side*m[5],side*m[6]]}
}
function clearFrame(gl:WebGL2RenderingContext,layer:XRWebGLLayer){
 gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer)
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
}
type Receive=(hit:Hit|undefined,project:Project,tracked:boolean)=>void
function sample(frame:XRFrame,space:XRReferenceSpace,source:XRHitTestSource,view:XRView,samples:Hit[],update:Receive){
 const hit=frame.getHitTestResults(source)[0]?.getPose(space)
 const project=projection(view.transform.inverse.matrix,view.projectionMatrix)
 if(!hit||hit.emulatedPosition){samples.length=0;update(undefined,project,true);return}
 const h=surfaceHit(hit,view.transform.position)
 const mark=withSpread(samples,h)
 if(mark)Object.assign(mark,{normal:h.normal})
 update(mark,project,true)
}
export async function follow(open:Tracker,root:HTMLElement,signal:AbortSignal,update:Receive,create?:LayerFactory){
 signal.throwIfAborted()
 const session=await open(root,signal)
 if(signal.aborted){await session.end();return}
 let hits:XRHitTestSource|undefined,ended=false,model:TrackedLayer|undefined
 const samples:Hit[]=[]
 const completed=new Promise<void>((resolve,reject)=>{
  const stop=(problem:boolean,exit=false)=>{
   if(ended)return
   ended=true
   try{hits?.cancel()}catch{/* runtime may already have ended */}
   if(exit)reject(new DOMException('Tracking closed.','AbortError'))
   else if(problem)reject(Error('Tracking stopped. Try again in better light.'))
   else resolve()
  }
  session.addEventListener('end',()=>stop(true,true),{once:true})
  session.addEventListener('visibilitychange',()=>{if(session.visibilityState==='hidden')stop(true,true)})
  signal.addEventListener('abort',()=>stop(false),{once:true})
  const gl=document.createElement('canvas').getContext('webgl2',{alpha:true,xrCompatible:true})
  if(!gl||!session.domOverlayState||!session.requestHitTestSource){stop(true);return}
  const layer=new XRWebGLLayer(session,gl,{alpha:true,depth:true})
  model=create?.(gl)
  session.updateRenderState({baseLayer:layer})
  Promise.all([session.requestReferenceSpace('local'),session.requestReferenceSpace('viewer')]).then(async([space,viewer])=>{
   if(ended)return
   space.addEventListener('reset',()=>stop(true))
   hits=await session.requestHitTestSource!({space:viewer})
   if(!hits)throw Error('Missing hit source')
   if(ended){hits.cancel();return}
   let previous=-Infinity
   function frame(time:number,f:XRFrame){
    if(ended||!gl||!hits)return
    try{
     session.requestAnimationFrame(frame)
     clearFrame(gl,layer)
     const pose=f.getViewerPose(space),view=pose?.views[0]
     if(!view||pose?.emulatedPosition){
      samples.length=0;previous=-Infinity;update(undefined,()=>undefined,false);return
     }
     // Stable marks need a fresh hit. Already placed meshes need only a valid viewer pose.
     if(time-previous>=66){
      if(time-previous>400)samples.length=0
      previous=time
      sample(f,space,hits,view,samples,update)
     }
     model?.render(layer,pose.views)
    }catch{stop(true)}
   }
   session.requestAnimationFrame(frame)
  }).catch(()=>stop(true))
 })
 try{await completed}finally{ended=true;try{model?.dispose()}finally{await session.end().catch(()=>{})}}
}

// Endpoint spread describes only the observed hit clusters. Pose drift, scale
// bias and surface identification remain unknown, even with identical samples.
export function segment(a:Hit,b:Hit){
 const length=span(a.point,b.point)
 if(length<.05||length>15)throw Error('Aim at an endpoint 5 cm to 15 m away.')
 const horizontal=Math.hypot(b.point[0]-a.point[0],b.point[2]-a.point[2])
 const rise=b.point[1]-a.point[1]
 const spread=(v?:number)=>v!==undefined&&Number.isFinite(v)&&v>=0?Math.ceil(v*1000):null
 const startMm=spread(a.spreadM),endMm=spread(b.spreadM)
 return {length,horizontal,rise,startMm,endMm}
}
