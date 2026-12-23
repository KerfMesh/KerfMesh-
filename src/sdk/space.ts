import type {Box} from './dynamics'
export type Room={width:number;depth:number;height:number}
export function roomAreas(room:Room,openings:{width:number;height:number}[]){
 const {width:w,depth:d,height:h}=room
 if(![w,d,h,...openings.flatMap(o=>[o.width,o.height])].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid room')
 const wall=2*(w+d)*h-openings.reduce((n,o)=>n+o.width*o.height,0)
 if(wall<0)throw Error('Invalid openings')
 return {floor:w*d,wall}
}
/** Yaw in radians, positive from +X toward +Z in plan. */
export function rotateXZ(x:number,z:number,yaw:number){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 return {x:x*c-z*s,z:x*s+z*c}
}
export function footprint(b:Box){
 const a=b.yaw??0,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
 return {x:(c*b.size[0]+s*b.size[2])/2,z:(s*b.size[0]+c*b.size[2])/2}
}
export function corners(b:Box){
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
  const p=rotateXZ(u*b.size[0]/2,v*b.size[2]/2,b.yaw??0)
  return {x:p.x+b.center[0],z:p.z+b.center[2]}
 })
}
function fromCorners(a:Box,b:Box){
 let best=Infinity
 for(const p of corners(a)){
  const q=rotateXZ(p.x-b.center[0],p.z-b.center[2],-(b.yaw??0))
  best=Math.min(best,Math.hypot(Math.max(0,Math.abs(q.x)-b.size[0]/2),Math.max(0,Math.abs(q.z)-b.size[2]/2)))
 }
 return best
}
// Separating axes give penetration. For separated boxes use the closest
// vertex/edge distance in plan, combined with vertical clearance.
function planGap(a:Box,b:Box){
 const dx=a.center[0]-b.center[0],dz=a.center[2]-b.center[2]
 function axes(u:Box,v:Box){
  const d=rotateXZ(dx,dz,-(u.yaw??0)),r=footprint({...v,yaw:(v.yaw??0)-(u.yaw??0)})
  return Math.max(Math.abs(d.x)-u.size[0]/2-r.x,Math.abs(d.z)-u.size[2]/2-r.z)
 }
 return Math.max(axes(a,b),axes(b,a))
}
function vertical(a:Box,b:Box){
 return Math.abs(a.center[1]-b.center[1])-(a.size[1]+b.size[1])/2
}
export function overlaps(a:Box,b:Box,tolerance=1e-7){
 return vertical(a,b)<-tolerance&&planGap(a,b)<-tolerance
}
export function separation(a:Box,b:Box) {
 const dy=vertical(a,b),gap=planGap(a,b)
 return gap<=0?Math.max(gap,dy):Math.hypot(Math.min(fromCorners(a,b),fromCorners(b,a)),Math.max(0,dy))
}
export class Journal<T> {
 private list:T[]
 private cursor=0
 revision=0
 constructor(initial:T,private validate:(value:T)=>void){validate(initial);this.list=[initial]}
 get value(){return this.list[this.cursor]}
 get canUndo(){return this.cursor>0}
 get canRedo(){return this.cursor+1<this.list.length}
 change(edit:(draft:T)=>void){
   const draft=structuredClone(this.value)
   edit(draft);this.validate(draft)
   this.list.splice(++this.cursor,this.list.length,draft)
   if(this.list.length>60){this.list.shift();this.cursor--}
   this.revision++
 }
 move(step:1|-1){if(this.list[this.cursor+step]){this.cursor+=step;this.revision++}}
}
