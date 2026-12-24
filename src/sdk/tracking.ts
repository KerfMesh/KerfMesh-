/// <reference types="webxr" />
import type {Point} from './survey'
export type Hit={point:Point;up:number;spreadM?:number}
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
export async function follow(open:Tracker,root:HTMLElement,signal:AbortSignal,update:(hit:Hit|undefined,project:Project)=>void){
 signal.throwIfAborted()
 const session=await open(root,signal)
 if(signal.aborted){await session.end();return}
 let hits:XRHitTestSource|undefined,ended=false
 const samples:Hit[]=[]
 const completed=new Promise<void>((resolve,reject)=>{
  const stop=(problem:boolean)=>{
   if(ended)return
   ended=true
   try{hits?.cancel()}catch{/* runtime may already have ended */}
   if(problem)reject(Error('Tracking stopped. Try again in better light.'))
   else resolve()
  }
  session.addEventListener('end',()=>stop(true),{once:true})
  session.addEventListener('visibilitychange',()=>{if(session.visibilityState==='hidden')stop(true)})
  signal.addEventListener('abort',()=>stop(false),{once:true})
  const gl=document.createElement('canvas').getContext('webgl2',{alpha:true,xrCompatible:true})
  if(!gl||!session.domOverlayState||!session.requestHitTestSource){stop(true);return}
  const layer=new XRWebGLLayer(session,gl,{alpha:true})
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
     gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer)
     gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
     if(time-previous<66)return
     if(time-previous>400)samples.length=0
     previous=time
     const pose=f.getViewerPose(space),view=pose?.views[0]
     const hit=f.getHitTestResults(hits)[0]?.getPose(space)
     if(!view||pose?.emulatedPosition||!hit||hit.emulatedPosition){
      samples.length=0;update(undefined,()=>undefined);return
     }
     const {x,y,z}=hit.transform.position
     update(withSpread(samples,{point:[x,y,z],up:hit.transform.matrix[5]}),
      projection(view.transform.inverse.matrix,view.projectionMatrix))
    }catch{stop(true)}
   }
   session.requestAnimationFrame(frame)
  }).catch(()=>stop(true))
 })
 try{await completed}finally{ended=true;await session.end().catch(()=>{})}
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
