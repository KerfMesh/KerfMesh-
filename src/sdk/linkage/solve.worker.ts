import {inferMotion} from './detection'
import {sweep} from './sweep'
import type {TessellatedPart} from '../kernel'
import type {Strokes} from './actuators'

type Request={parts:TessellatedPart[];index:number|{driver?:string;relativeDensities?:number[]}}
function prepare({parts,index}:Request){
 const {review,plans}=inferMotion(parts)
 if(!plans.length)throw Error('No supported joint found. Check for separate solids and matching cylinder or sphere faces.')
 self.postMessage({review})
 const chosen=typeof index==='number'?plans[index]:plans.find(plan=>
  plan.followers.length && (!index.driver || parts[plan.driver].id===index.driver))
 if(typeof index!=='number'&&!chosen)throw Error('No linked drive recognized for this part.')
 if(!chosen)throw Error('Select a listed motion candidate.')
 // Only the worker owns these clones. The solved mechanism needs no triangles.
 for(const p of parts)Object.assign(p,{positions:new Float32Array(),triangleFaces:new Uint32Array()})
 return {parts,chosen,densities:typeof index==='number'?undefined:index.relativeDensities}
}
function send(study:ReturnType<typeof sweep>){
 const transfer=[study.transforms.buffer,study.values.buffer]
 if(study.grid)transfer.push(study.grid.values.buffer as ArrayBuffer)
 if(study.grid?.pitch)transfer.push(study.grid.pitch.buffer as ArrayBuffer)
 self.postMessage({study},{transfer})
}
let cached:ReturnType<typeof prepare>|undefined
self.onmessage=({data}:{data:Partial<Request>&{strokes?:Strokes;from?:Strokes}})=>{
 try{
  if(data.parts&&data.index!==undefined)cached=prepare({parts:data.parts,index:data.index})
  if(!cached)throw Error('Reopen the motion study.')
  const {parts,chosen,densities}=cached
  const plan=data.strokes?chosen.adjust?.(data.strokes):chosen
  if(!plan)throw Error('No matching actuator linkage.')
  const study=sweep(parts,plan,densities,data.from)
  if(data.strokes&&!study.cycle)throw Error('Cannot complete a turn. Reduce the stroke.')
  send(study)
 }catch(e){self.postMessage({error:e instanceof Error?e.message:'Unable to solve this linkage.'})}
}
