import type { SavedDimension, XYZ } from '../sdk'
import { badges, corner, savedBadges, type Badge, type Frame, type Point } from './dimensions'

// Project each pair together with its optional world base or pair of directions.
// The orthographic camera preserves differences of projected vectors.
export function projectionPlan(rows:SavedDimension[]) {
  const points=rows.flatMap(d=>d.witnesses.map(w=>w.pointM))
  const origin=points.length
  if (rows.some(d=>d.angular)) points.push([0,0,0])
  const extras=rows.map(d=>{
    const index=points.length
    if (d.triangle) points.push(d.triangle.base)
    if (d.angular) {
      const [a,b]=d.angular.directions
      const dot=a.reduce((n,x,i)=>n+x*b[i],0)
      // A mixed pair compares the line to its projection on the plane.
      const target:XYZ=d.angular.kind.endsWith('-plane')
        ? [a[0]-dot*b[0],a[1]-dot*b[1],a[2]-dot*b[2]]
        : dot<0?[-b[0],-b[1],-b[2]]:b
      const length=Math.hypot(...target)
      points.push(a,length<1e-10?a:[target[0]/length,target[1]/length,target[2]/length])
    }
    return index
  })
  return {points,extras,origin,rows}
}

type Plan=ReturnType<typeof projectionPlan>
const xy=(p:Point)=>p.x+','+p.y

/** Constant-size projected angular glyph at the midpoint of the saved witnesses. */
function anglePath(a:Point,b:Point,o:Point,u:Point,v:Point,radians:number) {
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2
  const ax=u.x-o.x,ay=u.y-o.y,bx=v.x-o.x,by=v.y-o.y
  const scale=Math.max(Math.hypot(ax,ay),Math.hypot(bx,by))
  const sine=Math.sin(radians)
  if (sine<1e-6 || !scale || Math.abs(ax*by-ay*bx)<scale*scale*.025) return ''
  const at=(t:number,r:number)=>{
    const f=Math.sin(radians-t)*r/(sine*scale),g=Math.sin(t)*r/(sine*scale)
    return xy({x:x+ax*f+bx*g,y:y+ay*f+by*g})
  }
  const arc=Array.from({length:17},(_,i)=>at(radians*i/16,20))
  return 'M'+at(0,27)+' L'+x+','+y+' L'+at(radians,27)+' M'+arc.join(' L')
}

export function annotationLayout(frame:Frame,points:Point[],plan:Plan,format:(mm:number)=>string,titles:string[]) {
  if (points.length!==plan.points.length) return []
  const primary=savedBadges(frame,points.slice(0,plan.origin),titles)
  const reserved:Badge[]=[...primary]
  const pixel=(i:number)=>({x:points[i].x*frame.width,y:points[i].y*frame.height})
  return primary.map(item=>{
    const {a,b,index}=item
    const d=plan.rows[index],at=plan.extras[index]
    const arc=d.angular ? anglePath(a,b,pixel(plan.origin),pixel(at),pixel(at+1),d.angleDegrees!*Math.PI/180) : ''
    const t=d.triangle
    if (!t) return {...item,arc,diagram:undefined}
    const [foot,source]=t.foot?[b,a]:[a,b]
    const base=pixel(at)
    const square=corner(foot,source,base,d.distanceMM,d.offsetMM!)
    const labels=badges(frame,[foot,source,base],['',format(d.offsetMM!),format(d.diagonalMM!)],reserved)
    reserved.push(...labels)
    return {...item,arc,diagram:{base,square,labels,vertices:[foot,base,source].map(xy).join(' '),
      legs:'M'+xy(foot)+' L'+xy(base)+' L'+xy(source)}}
  })
}
