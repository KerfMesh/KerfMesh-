import type {Pose,ViewResult} from './view-match'

// Reproduce object-fit:cover on the raw video. The 3D layer is never sampled.
export function videoCrop(vw:number,vh:number,w:number,h:number){
 const scale=Math.min(vw/w,vh/h),sw=w*scale,sh=h*scale
 return {sx:(vw-sw)/2,sy:(vh-sh)/2,sw,sh}
}
export function viewMatrix(m:Pose,sx:number,sy:number){
 return 'matrix('+[m.a,m.b*sy/sx,-m.b*sx/sy,m.a,m.x*sx,m.y*sy].join(',')+')'
}
export type ViewUpdate={kind:'matched';matrix:string;holding?:boolean}|{kind:'searching'}|{kind:'error';message:string}
// Smooth only small errors in the displayed transform. During a brief
// interruption hold the last pose without integrating motion or updating the pin.
export function displayPose(){
 let last:Pose|undefined,at=-Infinity
 return (now:number,pose?:Pose)=>{
  if(now-at>450)last=undefined
  if(!pose)return last&&{pose:last,holding:true}
  const prev=last
  if(prev){
   const change=Math.hypot(pose.x-prev.x,pose.y-prev.y,320*(pose.a-prev.a),320*(pose.b-prev.b))
   const mix=Math.min(1,.28+change/10)
   const blend=(key:keyof Pose)=>prev[key]+(pose![key]-prev[key])*mix
   pose={a:blend('a'),b:blend('b'),x:blend('x'),y:blend('y')}
  }
  at=now;last=pose
  return {pose,holding:false}
 }
}
export function watchView(video:HTMLVideoElement,update:(result:ViewUpdate)=>void){
 const w=video.clientWidth,h=video.clientHeight,vw=video.videoWidth,vh=video.videoHeight
 const scale=320/Math.max(w,h)
 const width=Math.round(w*scale),height=Math.round(h*scale)
 if(!w||!h||!vw||!vh||Math.min(width,height)<64)throw Error('Check the camera view.')
 const crop=videoCrop(vw,vh,w,h)
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 if(!ctx)throw Error('Preview unavailable')
 const worker=new Worker(new URL('./view-match.worker.ts',import.meta.url),{type:'module'})
 let busy=false,done=false,frameTime=-1,last=performance.now(),sent=last,waiting=false
 const stable=displayPose()
 // Keep normal sampling at 10 Hz. After a miss, take the next decoded
 // frame as soon as the worker is free. The matcher still needs two hits.
 let pending:number|undefined,missedAt:number|undefined
 const timer=setInterval(sample,100)
 function resume(){
  if(done||pending!==undefined)return
  if(typeof video.requestVideoFrameCallback==='function'){
   pending=video.requestVideoFrameCallback(()=>{pending=undefined;sample()})
  }else pending=globalThis.setTimeout(()=>{pending=undefined;sample()},34) as unknown as number
 }
 function clearPending(){
  if(pending===undefined)return
  if(typeof video.cancelVideoFrameCallback==='function')video.cancelVideoFrameCallback(pending)
  else clearTimeout(pending)
  pending=undefined
 }
 function close(){
  if(done)return
  done=true;clearPending();clearInterval(timer);worker.terminate()
  canvas.width=canvas.height=0
 }
 function fail(message='View matching stopped. You can still align manually.'){
  if(done)return
  close();update({kind:'error',message})
 }
 function resized(){
  return video.clientWidth!==w||video.clientHeight!==h||video.videoWidth!==vw||video.videoHeight!==vh
 }
 // A cold worker can take longer than the camera cadence. Hide stale
 // overlays but keep the reference through temporary video interruptions.
 function stalled(){
  const now=performance.now()
  if(busy&&now-sent>15000){fail('Matching timed out. Check the preview and pin again.');return true}
  if(!waiting&&!stable(now)&&now-last>500){waiting=true;update({kind:'searching'})}
  return false
 }
 function sample(){
  if(done)return
  if(resized()){
   fail('Camera size changed. Check alignment and pin again.');return
  }
  if(stalled()||busy||video.readyState<2||video.currentTime===frameTime)return
  try{
   frameTime=video.currentTime
   ctx!.drawImage(video,crop.sx,crop.sy,crop.sw,crop.sh,0,0,width,height)
   const pixels=ctx!.getImageData(0,0,width,height).data
   sent=performance.now();busy=true
   worker.postMessage({width,height,pixels},[pixels.buffer])
  }catch{fail()}
 }
 worker.onmessage=({data}:MessageEvent<ViewResult>)=>{
  if(done)return
  busy=false
  if(data.kind!=='weak'&&performance.now()-sent>500){resume();return}
  if(data.kind==='searching'){
   // Limit the initial burst on phones. Even after sustained loss, take
   // the confirmation frame immediately when the original pin is likely.
   missedAt??=performance.now()
   if(data.candidate||performance.now()-missedAt<1000)resume()
  }else{missedAt=undefined;clearPending()}
  waiting=false;last=performance.now()
  if(data.kind==='weak')fail('Too few distinct details. Include a door, shelf or sign and pin again.')
  else{
   const visible=stable(last,data.kind==='matched'?data.pose:undefined)
   if(visible)update({kind:'matched',holding:visible.holding,matrix:viewMatrix(visible.pose,w/width,h/height)})
   else update({kind:'searching'})
  }
 }
 worker.onerror=()=>fail()
 worker.onmessageerror=()=>fail()
 sample()
 return close
}
