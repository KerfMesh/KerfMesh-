import {inferMotion} from './detection'
import {sweep} from './sweep'
import type {TessellatedPart} from '../kernel'
self.onmessage=({data}:{data:{parts:TessellatedPart[];index:number|{driver?:string;relativeDensities?:number[]}}})=>{
 try{
  const {review,plans}=inferMotion(data.parts)
  if(!plans.length)throw Error('No supported joint found. Check for separate solids and matching cylinder or sphere faces.')
  self.postMessage({review})
  const request=data.index
  const chosen=typeof request==='number'?plans[request]:plans.find(plan=>
   plan.followers.length && (!request.driver || data.parts[plan.driver].id===request.driver))
  if(typeof request!=='number'&&!chosen)throw Error('No linked drive recognized for this part.')
  if(!chosen)throw Error('Select a listed motion candidate.')
  const study=sweep(data.parts,chosen,typeof request==="number"?undefined:request.relativeDensities)
  self.postMessage({study},{transfer:[study.transforms.buffer,study.values.buffer]})
 }catch(e){self.postMessage({error:e instanceof Error?e.message:'Unable to solve this linkage.'})}
}
