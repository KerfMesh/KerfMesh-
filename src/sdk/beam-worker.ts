import type {BeamRequest,BeamReport} from './beam-report'
export function studyBeam(request:BeamRequest,signal:AbortSignal):Promise<BeamReport>{
 return new Promise((resolve,reject)=>{
  signal.throwIfAborted()
  const revision=request.revision
  const worker=new Worker(new URL('./beam.worker.ts',import.meta.url),{type:'module'})
  const timer=setTimeout(fail,10000)
  function stop(){clearTimeout(timer);worker.terminate();signal.removeEventListener('abort',fail)}
  function fail(){stop();reject(signal.reason??Error('Beam study unavailable. Check the material and load.'))}
  signal.addEventListener('abort',fail,{once:true})
  worker.onmessage=({data})=>{
   if(data?.result?.revision!==revision||signal.aborted){fail();return}
   stop();resolve(data.result)
  }
  worker.onerror=worker.onmessageerror=fail
  try{worker.postMessage(request)}catch{fail()}
 })
}
