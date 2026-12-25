import {inferMotion} from './detection'
import {sweep} from './sweep'
import type {TessellatedPart} from '../kernel'
self.onmessage=({data}:{data:{parts:TessellatedPart[];index:number}})=>{
 try{
  const {review,plans}=inferMotion(data.parts)
  if(!plans.length)throw Error('No supported joint found. Check for separate solids and matching cylinder or sphere faces.')
  self.postMessage({review})
  const chosen=plans[data.index]
  if(!chosen)throw Error('Select a listed motion candidate.')
  const study=sweep(data.parts,chosen)
  self.postMessage({study},{transfer:[study.transforms.buffer,study.values.buffer]})
 }catch(e){self.postMessage({error:e instanceof Error?e.message:'Unable to solve this linkage.'})}
}
