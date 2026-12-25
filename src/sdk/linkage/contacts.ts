import {Vector3 as V} from 'three'
import {at,distance,same,type Item,type Line,type Bore,type Ball} from './features'
export type Joint={a:number;b:number;axis:Line;kind:'ball'|'pin'|'pattern';radius:number;overlap:boolean}
export const other=(j:Joint,i:number)=>j.a===i?j.b:j.a
export const touches=(j:Joint,i:number)=>j.a===i||j.b===i
function seat(a:Ball,b:Ball){
 return a.p.distanceTo(b.p)<.00005&&Math.abs(a.r-b.r)<Math.max(.00005,a.r*.005)
}
export function sockets(a:Item,b:Item){
 return a.balls.filter(x=>b.balls.some(y=>seat(x,y)))
}
function match(x:Bore,y:Bore):Joint['axis']|undefined{
 if(Math.abs(x.r-y.r)>Math.max(.0001,x.r*.025)||!same(x,y))return
 if(distance(x,at(y))>(y.hi-y.lo)/2+3*x.r)return
 return {p:at(x).lerp(at(y),.5),d:x.d}
}
function between(a:Item,b:Item):Joint[]{
 const hits:Joint[]=[]
 for(const x of a.bores)for(const y of b.bores){
  const axis=match(x,y)
  if(!axis||hits.some(h=>same(h.axis,axis)))continue
  const overlap=distance(x,at(y))<(y.hi-y.lo)/2-1e-6
  hits.push({a:a.id,b:b.id,kind:'pin',axis,radius:x.r,overlap})
 }
 // Several independent matching lines suggest a fastener pattern.
 if(hits.length>1)for(const h of hits)h.kind='pattern'
 for(const {p,r} of sockets(a,b))hits.push({a:a.id,b:b.id,axis:{p,d:new V(0,1,0)},kind:'ball',radius:r,overlap:true})
 return hits
}
export function contacts(items:Item[]){
 const joints:Joint[]=[]
 for(const a of items)for(const b of items)if(a.id<b.id){
  joints.push(...between(a,b))
  if(joints.length>4096)throw Error('Too many candidate joints. Export a smaller subassembly.')
 }
 return joints
}
