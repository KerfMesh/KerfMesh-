import type {Site} from './site-plan'

type Span=Site['parts'][number]|Site['branches'][number]

// Orient the duct outline and the mounting bars in the same projected frame.
// Scale the taper by its share of the span, also for oblique side elevations.
export function projected(l:Span,a:number[],b:number[],scale:number,dimension:'width'|'height'){
 const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
 const rotation=Math.atan2(dy,dx)*180/Math.PI
 const transform='translate('+a.join(' ')+') rotate('+rotation+')'
 const half=Math.max(1.5,l.p[dimension]*scale/2000)
 const inlet='fromP' in l?Math.max(1.5,l.fromP[dimension]*scale/2000):half
 const taper='taperM' in l?length*l.taperM/l.lengthM:0
 const points=[[0,-inlet],[taper,-half],[length,-half],[length,half],[taper,half],[0,inlet]].join(' ')
 return {rotation,transform,half,points}
}
