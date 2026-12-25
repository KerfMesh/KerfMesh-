import {twist} from '../../sdk/view-gestures'
import type { Room } from '../../sdk/space'
import type { Shape } from './scene'
export type Camera={angle:number;pitch:number;zoom:number;panX:number;panY:number;fit?:string}
export type Render={camera:Camera;room:Room;shapes:Shape[];width:number;height:number;fast:boolean;thumbnail?:boolean;night:boolean;revision:number}
export function projection(r:Room,c:Camera,w:number,h:number) {
 const a=Math.sin(c.angle),b=Math.cos(c.angle),s=Math.sin(c.pitch),t=Math.cos(c.pitch)
 // Fit to a reference pose. Orbit never changes metres per pixel.
 const plan=c.fit==='Plan',front=c.fit==='Front',tile=c.fit==='Tile'
 const span=plan||front?r.width:Math.hypot(r.width+.13,r.depth+.13)
 const extent=plan?r.depth:front?r.height+.11*r.depth:tile?(r.depth*b+r.width*a)*s+r.height*t:Math.hypot(span,r.height+.13)
 // In Lens, use a fixed eye distance outside the room sphere. Zoom
 // changes focal length only, preserving the cursor and pinch anchors.
 const inv=c.fit==='Lens'?1/(1.65*extent):0
 const scale=inv?.92*Math.min(w,h)/extent*c.zoom:Math.min(w/(tile?r.width*b+r.depth*a:span),h/extent)*.958*c.zoom
 const cx=w*(.5+c.panX),cy=h*(.5+c.panY)
 const X=r.width/2,Y=r.height/2,Z=r.depth/2
 return {scale,a,b,s,t,cx,cy,X,Y,Z,inv,
  project(x:number,y:number,z:number){
   const u=b*(x-X)-a*(z-Z),l=a*(x-X)+b*(z-Z),d=t*l+s*(y-Y)
   const factor=scale/(1-d*inv)
   return {x:cx+u*factor,y:cy+(s*l-t*(y-Y))*factor}
  },
  pick(x:number,y:number){
   const v=(y-cy)/scale
   // Intersect the ray with y=0. Points beyond the horizon have no floor hit.
   const denominator=s+t*v*inv
   if(denominator<=1e-6)return
   const d=(t*v-Y)/denominator,k=1-d*inv
   const u=(x-cx)/scale*k,l=s*v*k+t*d
   return {x:X+b*u+a*l,z:Z-a*u+b*l}
  }}
}

export type Point={x:number;y:number}
export function home(fit='Room'):Camera{
 const angle=fit==='Room'||fit==='Lens'?.51:0,pitch=fit==='Plan'?Math.PI/2:fit==='Front'?.103:.48
 return {angle,pitch,fit,zoom:1,panX:0,panY:0}
}
// Normalized canvas anchors keep the same scene point under the pointer or pinch midpoint.
export function zoomAt(start:Camera,factor:number,from:Point,to=from):Camera{
 const zoom=Math.max(.35,Math.min(6,start.zoom*factor)),ratio=zoom/start.zoom
 return {...start,zoom,panX:to.x-.5-(from.x-.5-start.panX)*ratio,panY:to.y-.5-(from.y-.5-start.panY)*ratio}
}
export function pinch(start:Camera,before:Point[],now:Point[],w:number,h:number){
 const center=([a,b]:Point[])=>({x:(a.x+b.x)/(2*w),y:(a.y+b.y)/(2*h)})
 const distance=([a,b]:Point[])=>Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
 const next=zoomAt(start,distance(now)/distance(before),center(before),center(now))
 if(start.fit==='Room'||start.fit==='Lens'){
  const angle=twist(before,now)
  // A little finger wobble during a pinch should not turn the room.
  if(Math.abs(angle)>.055)next.angle=Math.max(0,Math.min(1.57,start.angle-angle+Math.sign(angle)*.055))
 }
 return next
}
export function snap(pt:{x:number;z:number},offset={x:0,z:0}){
 return {x:Math.round((pt.x+offset.x)*20)/20,z:Math.round((pt.z+offset.z)*20)/20}
}
