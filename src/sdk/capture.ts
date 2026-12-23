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
export async function openCamera(signal:AbortSignal,media=navigator.mediaDevices){
  signal.throwIfAborted()
  if(!media?.getUserMedia)throw Error('Camera unavailable. Enter dimensions manually.')
  const stream=await media.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920}},audio:false})
  const release=()=>stream.getTracks().forEach(track=>track.stop())
  // A permission request can resolve after the dialog has closed.
  if(signal.aborted){release();signal.throwIfAborted()}
  signal.addEventListener('abort',release,{once:true})
  return stream
}
