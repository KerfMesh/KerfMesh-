import type {Pose,ViewResult} from './view-match'

// Reproduce object-fit:cover on the raw video. The 3D layer is never sampled.
export function videoCrop(vw:number,vh:number,w:number,h:number){
 const scale=Math.min(vw/w,vh/h),sw=w*scale,sh=h*scale
 return {sx:(vw-sw)/2,sy:(vh-sh)/2,sw,sh}
}
export function viewMatrix(m:Pose,sx:number,sy:number){
 return 'matrix('+[m.a,m.b*sy/sx,-m.b*sx/sy,m.a,m.x*sx,m.y*sy].join(',')+')'
}
export type ViewUpdate={kind:'matched';matrix:string}|{kind:'searching'}|{kind:'error';message:string}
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
 const timer=setInterval(sample,100)
 function close(){
  if(done)return
  done=true;clearInterval(timer);worker.terminate()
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
  if(now-last>500&&!waiting){waiting=true;update({kind:'searching'})}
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
  if(data.kind!=='weak'&&performance.now()-sent>500)return
  waiting=false;last=performance.now()
  if(data.kind==='weak')fail('Too few distinct details. Include a door, shelf or sign and pin again.')
  else if(data.kind==='searching')update(data)
  else update({kind:'matched',matrix:viewMatrix(data.pose,w/width,h/height)})
 }
 worker.onerror=()=>fail()
 worker.onmessageerror=()=>fail()
 sample()
 return close
}
