// A single front-facing plane only. No depth, pose or perspective correction.
export type Pixel = {x:number;y:number}
export type Observation = {
  source:'Camera'|'Photo'|'Depth scan'|'Tracked AR'
  at:number
  referenceM:number
  metres:number
  quality:'approximate'
  uncertaintyM:null
}

export function ruler(points:readonly Pixel[],width:number,height:number,referenceM:number) {
  if (![width,height].every(n=>Number.isInteger(n)&&n>0&&n<=2048) ||
      points.length!==4 || points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||
        p.x<0||p.y<0||p.x>width||p.y>height)) throw Error('Mark four points inside the image.')
  if(!Number.isFinite(referenceM)||referenceM<.05||referenceM>10)
    throw Error('Enter a known length from 50 to 10,000 mm.')
  const span=(i:number)=>Math.hypot(points[i].x-points[i+1].x,points[i].y-points[i+1].y)
  const scale=span(0),target=span(2)
  if(scale<Math.max(20,Math.max(width,height)*.08))throw Error('Use a longer reference or move closer.')
  if(target<12)throw Error('The measured points are too close. Move closer and retry.')
  return Math.round(referenceM*target/scale*100)/100
}

export type CameraProvider=(signal:AbortSignal)=>Promise<MediaStream>
// Some embedded browsers provide live video but lack AbortSignal.any.
export function cameraSignal(view:AbortSignal,host:AbortSignal){
  if(view.aborted)return view
  if(host.aborted)return host
  const joined=new AbortController()
  function release(){
    view.removeEventListener('abort',release)
    host.removeEventListener('abort',release)
    joined.abort()
  }
  view.addEventListener('abort',release)
  host.addEventListener('abort',release)
  return joined.signal
}
// Embedded hosts may deny the camera regardless of the site's permission.
// Only use a definite denial as a hint after a failed camera request.
type CameraPolicy={allowsFeature:(name:string)=>boolean}
export function hostBlocksCamera(doc:Document){
  const policies=doc as Document&{permissionsPolicy?:CameraPolicy;featurePolicy?:CameraPolicy}
  try{return (policies.permissionsPolicy??policies.featurePolicy)?.allowsFeature('camera')===false}
  catch{return false}
}
export function cameraHelp(error:unknown,blockedByHost=false){
  if(blockedByHost)return 'Live camera blocked by this page. Open the planner in your browser or use a photo here.'
  switch((error as Error|undefined)?.name){
   case 'NotAllowedError':case 'SecurityError':
    return 'Camera access blocked. Allow the browser to use your camera, allow this site, then retry.'
   case 'NotReadableError':case 'AbortError':
    return 'Camera could not start. Close other camera apps and retry.'
   case 'NotFoundError':case 'OverconstrainedError':
    return 'No usable camera found in this browser.'
   case 'NotSupportedError':
    return 'This view does not provide live camera access.'
   default:return 'Live video could not start. Retry or use a room photo.'
  }
}
export async function openCamera(signal:AbortSignal,media=navigator.mediaDevices){
  signal.throwIfAborted()
  if(!media?.getUserMedia)throw new DOMException('Camera unavailable. Enter dimensions manually.','NotSupportedError')
  let stream:MediaStream
  try{
    stream=await media.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false})
  }catch(error){
    signal.throwIfAborted()
    // Relax constraints once for older camera drivers. Never retry a refusal.
    if(!['OverconstrainedError','NotFoundError','TypeError'].includes((error as Error)?.name))throw error
    stream=await media.getUserMedia({video:true,audio:false})
  }
  const release=()=>stream.getTracks().forEach(track=>track.stop())
  // A permission request can resolve after the dialog has closed.
  if(signal.aborted){release();signal.throwIfAborted()}
  signal.addEventListener('abort',release,{once:true})
  return stream
}

// Capability checks are hints. Some runtimes advertise AR but lack hit tests.
export async function placementMode(tracked:boolean,probe:()=>Promise<boolean>){
  try{if(tracked&&await probe())return 'tracked'}catch{/* fall through */}
  return 'manual'
}
export function mayFallback(error:unknown){
  const name=(error as Error | undefined)?.name
  return name!=='NotAllowedError'&&name!=='SecurityError'&&name!=='AbortError'
}

// The provider owns stream release on abort. Never attach a late result.
export async function previewVideo(open:CameraProvider,video:HTMLVideoElement,signal:AbortSignal,ended:()=>void){
  const stream=await open(signal)
  signal.throwIfAborted()
  const track=stream.getVideoTracks()[0]
  if(!track||track.readyState==='ended')throw Error('Camera stopped.')
  track.addEventListener('ended',ended,{once:true,signal})
  video.muted=true
  video.playsInline=true
  video.srcObject=stream
  signal.addEventListener('abort',()=>{if(video.srcObject===stream)video.srcObject=null},{once:true})
  await video.play()
  signal.throwIfAborted()
}

// The overlay is centred on the viewport. Align two projected points with
// two screen taps, without changing camera perspective or model coordinates.
type Pair=[number,number]
export function matchScreen(a:Pair,b:Pair,u:Pair,v:Pair){
 const len=(p:Pair,q:Pair)=>Math.hypot(q[0]-p[0],q[1]-p[1])
 const angle=(p:Pair,q:Pair)=>Math.atan2(q[1]-p[1],q[0]-p[0])
 const zoom=len(u,v)/len(a,b),theta=angle(u,v)-angle(a,b)
 if(![...a,...b,...u,...v].every(Number.isFinite)||len(u,v)<32||len(a,b)<12||zoom<.15||zoom>10)
  throw Error('Choose two distinct corners or rotate the view to face the back wall.')
 const c=Math.cos(theta)*zoom,s=Math.sin(theta)*zoom
 return {zoom,roll:theta*180/Math.PI,x:u[0]-c*a[0]+s*a[1],y:u[1]-s*a[0]-c*a[1]}
}
