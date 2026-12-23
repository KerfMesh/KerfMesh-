import type { Room } from '../../sdk/space'
import type { Shape } from './scene'
export type Camera={angle:number;pitch:number;zoom:number;panX:number;panY:number}
export type Render={camera:Camera;room:Room;shapes:Shape[];width:number;height:number;fast:boolean;night:boolean;revision:number}
export function projection(r:Room,c:Camera,w:number,h:number) {
 const a=Math.sin(c.angle),b=Math.cos(c.angle),s=Math.sin(c.pitch),t=Math.cos(c.pitch)
 const span=r.width*b+r.depth*a
 const extent=(r.depth*b+r.width*a)*s+r.height*t
 const scale=Math.min(w/span,h/extent)*.958*c.zoom
 const cx=w*(.5+c.panX),cy=h*(.5+c.panY)
 const X=r.width/2,Y=r.height/2,Z=r.depth/2
 return {scale,a,b,s,t,cx,cy,X,Y,Z,
  pick(x:number,y:number){
   const u=(x-cx)/scale,v=((y-cy)/scale-Y*t)/s
   return {x:X+b*u+a*v,z:Z-a*u+b*v}
  }}
}
