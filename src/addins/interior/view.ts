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
 const scale=Math.min(w/(tile?r.width*b+r.depth*a:span),h/extent)*.958*c.zoom
 const cx=w*(.5+c.panX),cy=h*(.5+c.panY)
 const X=r.width/2,Y=r.height/2,Z=r.depth/2
 return {scale,a,b,s,t,cx,cy,X,Y,Z,
  pick(x:number,y:number){
   const u=(x-cx)/scale,v=((y-cy)/scale-Y*t)/s
   return {x:X+b*u+a*v,z:Z-a*u+b*v}
  }}
}

export type Point={x:number;y:number}
export function home(fit='Room'):Camera{
 const angle=fit==='Room'?.51:0,pitch=fit==='Plan'?Math.PI/2:fit==='Front'?.103:.48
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
 return zoomAt(start,distance(now)/distance(before),center(before),center(now))
}
export function snap(pt:{x:number;z:number},offset={x:0,z:0}){
 return {x:Math.round((pt.x+offset.x)*20)/20,z:Math.round((pt.z+offset.z)*20)/20}
}
