// Shared, optional platform service. Never import the CAD engine at startup.
import type {TessellatedPart} from './kernel'
import type {Review} from './linkage/detection'
import type {Sweep} from './linkage/sweep'
import {openStep} from './step'
export {inferMotion,type Review} from './linkage/detection'
export {sweep,type Sweep} from './linkage/sweep'
export {advance,response,reading,location,type Load,type MotionState} from './linkage/drive'
export type {TessellatedPart}
export {createDrive,previewDensity,type RotaryDrive} from './linkage/motor'
export {assemblyPreview,driveAxis,alignment} from './linkage/preview'
export {motionScene} from './linkage/scene'
export async function motionParts(source:File|undefined,signal:AbortSignal){
 if(!source){
  const r=await fetch(new URL('step/four-bar.step',document.baseURI),{signal})
  if(!r.ok)throw Error('Example unavailable')
  source=new File([await r.blob()],'Four-bar.step')
 }
 const session=await openStep(source,signal,true)
 try{
  if(session.omittedParts||session.previewWarning?.includes('Incomplete'))throw Error('Incomplete STEP model. Check solids before solving.')
  return session.parts
 }finally{session.dispose()}
}
export function solveMotion(parts:readonly TessellatedPart[],index:number|{driver?:string;relativeDensities?:number[]},signal:AbortSignal,review:(r:Review)=>void){
 signal.throwIfAborted()
 const worker=new Worker(new URL('./linkage/solve.worker.ts',import.meta.url),{type:'module'})
 let cleanup=()=>worker.terminate()
 return new Promise<Sweep>((resolve,reject)=>{
  const fail=()=>reject(Error('Could not compute joint motion. Try a smaller assembly.'))
  const abort=()=>reject(signal.reason)
  signal.addEventListener('abort',abort,{once:true})
  const timer=setTimeout(fail,30000)
  worker.onmessage=({data})=>{
   if(data.error)reject(Error(data.error))
   else if(data.review)review(data.review)
   else resolve(data.study)
  }
  worker.onerror=worker.onmessageerror=fail
  try{worker.postMessage({parts,index})}catch{fail()}
  cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate()}
 }).finally(()=>cleanup())
}
