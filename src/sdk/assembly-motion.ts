// Shared, optional platform service. Never import the CAD engine at startup.
import type {TessellatedPart} from './kernel'
import type {Review} from './linkage/detection'
import type {Sweep} from './linkage/sweep'
import {openStep} from './step'
export {inferMotion,type Review} from './linkage/detection'
export {sweep,type Sweep} from './linkage/sweep'
export {advance,response,reactionsAt,reading,location,type Load,type MotionState} from './linkage/drive'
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

import type {Strokes} from './linkage/actuators'
export type {Strokes}
const sessions=new WeakMap<AbortSignal,Worker>()
export function adjustMotion(signal:AbortSignal,strokes:Strokes,from?:Strokes){
 signal.throwIfAborted()
 const worker=sessions.get(signal)
 if(worker)return request(worker,signal,from?{strokes,from}:{strokes},()=>{})
}
export function solveMotion(parts:readonly TessellatedPart[],index:number|{driver?:string;relativeDensities?:number[]},signal:AbortSignal,review:(r:Review)=>void,strokes?:Strokes,from?:Strokes){
 signal.throwIfAborted()
 if(sessions.has(signal))throw Error('Use a new study for a different mechanism.')
 const worker=new Worker(new URL('./linkage/solve.worker.ts',import.meta.url),{type:'module'})
 return request(worker,signal,{parts,index,strokes,from},review)
}
function release(signal:AbortSignal,worker:Worker){
 sessions.delete(signal)
 worker.terminate()
}
function request(worker:Worker,signal:AbortSignal,data:object,review:(r:Review)=>void){
 if(worker.onmessage)throw Error('Wait for the current solve.')
 let cleanup=()=>{}
 return new Promise<Sweep>((resolve,reject)=>{
  const fail=()=>{
   release(signal,worker)
   reject(Error('Could not compute joint motion. Try a smaller assembly.'))
  }
  const abort=()=>reject(signal.reason)
  signal.addEventListener('abort',abort,{once:true})
  const timer=setTimeout(fail,30000)
  worker.onmessage=({data})=>{
   if(data.error)return reject(Error(data.error))
   if(data.review)return review(data.review)
   if(data.study.controls&&!sessions.has(signal)){
    sessions.set(signal,worker)
    signal.addEventListener('abort',()=>release(signal,worker),{once:true})
   }
   resolve(data.study)
  }
  worker.onerror=worker.onmessageerror=fail
  cleanup=()=>{
   clearTimeout(timer)
   signal.removeEventListener('abort',abort)
   worker.onmessage=worker.onerror=worker.onmessageerror=null
   if(!sessions.has(signal))worker.terminate()
  }
  try{worker.postMessage(data)}catch{fail()}
 }).finally(()=>cleanup())
}

export {strokeFields,strokeValues,strokeTargets,circuitFields,circuit} from './linkage/stroke-fields'
export {moveStrokes,exampleCircuit,pressureLimit,type DriveContext,type Circuit} from './linkage/travel'
export {bladeModel,bladeLoads,type BladeInput,type BladeModel} from './linkage/blades'
export {buildContact,outerBody,testStop,clearance,type ContactMap,type StopBall} from './linkage/impact'
