import {axes,span,type Hit,type Project} from '../../sdk/tracking'
import type {Point} from '../../sdk/survey'
import {corners} from '../../sdk/space'
import {fits,box,emptyRoom,validate,type Design,type Item} from './design'
import type {DraftRoom} from './reconstruct'
const round=(n:number)=>Math.round(n*100)/100
export function floorPoint(hit:Hit,base?:Point){
 if(hit.up<.94||!Number.isFinite(hit.up)||!hit.point.every(Number.isFinite)||
   (base&&Math.abs(base[1]-hit.point[1])>.08))throw Error('Aim at a level area of the same floor.')
 return hit.point
}
export function measured(a:Point,b:Point){
 const length=span(a,b),metres=round(length)
 if(length<.05||length>15)throw Error('Mark distinct points within 15 metres.')
 return {source:'Tracked AR' as const,at:Date.now(),referenceM:0,metres,quality:'approximate' as const,uncertaintyM:null}
}
export function traced(doc:Design,[a,b,c,top]:Point[]):DraftRoom{
 if(!top)throw Error('Complete the four marks first.')
 const frame=axes(a,b),[x,y,z]=frame.local(c),height=top[1]-a[1]
 if(Math.abs(x)>.15||Math.abs(y)>.08||z<2)throw Error('Third mark must be the front-left floor corner.')
 const d=structuredClone(doc)
 emptyRoom(d)
 const width=round(frame.width),depth=round(z)
 Object.assign(d.room,{width,depth,height:round(height),openings:false,windowBack:.3,
  windowWidth:Math.min(2.36,depth-.6),windowHeight:Math.min(2,height-.55),doorHeight:Math.min(2.18,height-.1)})
 const at=Date.now()
 d.room.observations={}
 for(const key of ['width','depth','height'] as const)
   d.room.observations[key]={...measured([0,0,0],[0,d.room[key],0]),at}
 validate(d)
 return {room:d.room,parts:[],skipped:0}
}
export function locate(doc:Design,p:Item,a:Point,b:Point,h:Hit,rotation:number){
 const frame=axes(a,b)
 if(Math.abs(frame.width-doc.room.width)>.12)throw Error('Back wall differs by over 12 cm. Check the room width or mark it again.')
 const [x,,z]=frame.local(floorPoint(h,a))
 const item={...p,x:round(x),z:round(z),rotation}
 return {item,clear:fits(doc,item),frame}
}
// Project the eight corners of the same oriented box used by clearance checks.
export function silhouette(p:Item,frame:ReturnType<typeof axes>,project:Project){
 const points=[0,p.height].flatMap(y=>corners(box(p)).map(({x,z})=>project(frame.world([x,y,z]))))
 const lines:string[]=[]
 for(let i=0;i<8;i++)for(const j of [i%4===3?i-3:i+1,i+4]){
  const a=points[i],b=points[j]
  if(a&&b)lines.push('M'+a.map(v=>Math.round(v*1000)).join(' ')+'L'+b.map(v=>Math.round(v*1000)).join(' '))
 }
 return lines.join(' ')
}
