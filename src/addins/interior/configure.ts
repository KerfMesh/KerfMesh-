import type {Binding,Changes} from '../../sdk/studio'
import {change,fields,read,sample,validate,type Item} from './design'

// A tool-scoped sandbox. The room command runs only after placement.
export function configure(item:Item,place:(p:Item)=>void):Binding {
 const sandbox=sample()
 sandbox.room.openings=false
 sandbox.parts=[{...item,x:2.8,z:2.2}]
 const descriptors=fields(sandbox).filter(f=>f.target===item.id&&
   ['width','depth','height','finish','mass'].includes(f.id.split('.')[1]))
   .map(f=>({...f,path:['Library',item.kind],scope:'tool' as const,trackable:false}))
 function build(values:Changes){
  if(Object.keys(values).some(id=>!descriptors.some(f=>f.id===id)))throw Error('Unknown component parameter')
  const d=structuredClone(sandbox)
  change(d,values)
  validate(d)
  return d.parts[0]
 }
 let revision=0
 return {document:sandbox.id,revision:()=>revision,fields:()=>descriptors,read:id=>read(sandbox,id),
  validate:build,commit:v=>{place(build(v));revision++},locate(){},undo(){},redo(){}}
}
