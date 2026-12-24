import type {Box,Frame,Study,Vec} from '../../sdk/dynamics'
import {box,doorway,fits,hasDoor,recess,type Design,type Item} from './design'

import {directions,type Direction} from './directions'
export {directions,type Direction} from './directions'
export function pushStudy(doc:Design,id:string,direction:Direction,revision:number){
 const selected=doc.parts.find(part=>part.id===id)
 if(!selected||!directions.includes(direction))throw Error('Select a component and a direction.')
 const {width:w,depth:d,height:h}=doc.room
 const obstacles:Box[]=[],labels:string[]=[]
 function add(name:string,b:Box){labels.push(name);obstacles.push(b)}
 doc.parts.forEach((part,i)=>{
  if(part.id!==id)add(part.kind+' '+(i+1),box(part))
 })
 add('Left wall',{center:[-.05,h/2,d/2],size:[.1,h,d]})
 add('Right wall',{center:[w+.05,h/2,d/2],size:[.1,h,d]})
 add('Back wall',{center:[w/2,h/2,-.05],size:[w,h,.1]})
 add('Front boundary',{center:[w/2,h/2,d+.05],size:[w,h,.1]})
 const cut=recess(doc)
 if(cut)add('Recess',cut)
 if(hasDoor(doc))add('Closed door',doorway(doc))
 const axis=direction==='Left'||direction==='Right'?'x':'z'
 const force:Vec=[0,0,0]
 force[axis==='x'?0:2]=selected.pushForce*(direction==='Left'||direction==='Back'?-1:1)
 const study:Study={version:1,revision,units:'SI',body:box(selected),massKg:selected.mass+(selected.load??0),
  gravity:[0,-9.80665,0],force,obstacles,hz:120,seconds:2,
  push:{axis,duration:selected.duration,friction:selected.friction,floor:{center:[w/2,-.1,d/2],size:[w,.2,d]}}}
 return {study,labels,selected,direction}
}
export type Push=ReturnType<typeof pushStudy>
export function position(push:Push,frame:Frame):Item{
 const p=push.selected
 const key=push.study.push!.axis
 return {...p,[key]:frame.center[key==='x'?0:2]}
}

// Contact solvers permit tiny penetrations. Keep the last clear point along
// the simulated path, never teleport beyond an intervening obstacle.
export function safePosition(doc:Design,push:Push,frames:Frame[]){
 const start=push.selected,key=push.study.push!.axis
 if(!doc.parts.includes(start))return
 let last=start
 for(const frame of frames){
  const candidate=position(push,frame)
  if(fits(doc,candidate)){last=candidate;continue}
  let end=candidate[key]
  for(let i=0;i<18;i++){
   const mid=(last[key]+end)/2,next={...last,[key]:mid}
   if(fits(doc,next))last=next
   else end=mid
  }
  break
 }
 const value=last[key],change=value-start[key]
 if(Math.abs(change)<.001)return
 const rounded={...start,[key]:(change>0?Math.floor(value*1000):Math.ceil(value*1000))/1000}
 if(Math.abs(rounded[key]-start[key])>=.000999&&fits(doc,rounded))return rounded
}
