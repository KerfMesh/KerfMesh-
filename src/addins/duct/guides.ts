import type {StudyDoc} from '../../sdk/studies'
import type {Project} from '../../sdk/tracking'
import type {XYZ} from '../../sdk/contracts'
import {advance,place,type Site} from './site-plan'
import {append,previewTurn} from './elbow'
import {turns} from './pipe-edit'
import {limit,vertical} from './site-fields'

// Guide placement and its visible dots always use the length in the stepper.
function aimed(s:Site,way:string):Site{
 return {...s,v:{...s.v,nextWay:way}}
}
export function addGuide(doc:StudyDoc,s:Site,way:string){
 if(vertical(way)||!turns(s).some(t=>t.way===way))throw Error('Select an available path.')
 return place(doc,append(aimed(s,way)))
}
// Resolve measured paths only when the drawing changes, never during orbit.
export function routes(doc:StudyDoc,s:Site,chosen:boolean){
 if(!s.prior||s.v.station!=='Run'||s.v.legCount>=limit)return
 const paths=turns(s).filter(t=>!vertical(t.way)).map(({way,name})=>{
  const option=aimed(s,way)
  const preview=previewTurn(doc,option,true)!
  return {way,label:name.replace(' 90°',''),selected:chosen&&way===s.v.nextWay,
   blocked:!!preview.problem,end:advance(s.end,way,option.v.nextLength)}
 })
 return {origin:s.end,paths}
}
export type Routes=ReturnType<typeof routes>
type Pixel={x:number;y:number}
type Mark={way:string;label:string;selected:boolean;blocked:boolean;tip:Pixel;tag:Pixel}
export type Layout={start:Pixel;marks:Mark[]}
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))
function pixel(project:Project,p:XYZ,w:number,h:number){
 const a=project(p)
 if(a)return {x:a[0]*w,y:a[1]*h}
}
function distance(a:Pixel,b:Pixel){return Math.hypot(a.x-b.x,a.y-b.y)}
function clampToView(a:Pixel,b:Pixel,w:number,h:number){
 const dx=b.x-a.x,dy=b.y-a.y
 const k=Math.min(1,dx?(dx>0?w-a.x:-a.x)/dx:1,dy?(dy>0?h-a.y:-a.y)/dy:1)
 return {x:a.x+dx*k,y:a.y+dy*k}
}
// Keep the dot trail on the measured axis. Labels may fan out when a
// shallow viewing angle brings two projected directions together.
function tagFor(start:Pixel,tip:Pixel,w:number,h:number,marks:Mark[]){
 const angle=Math.atan2(tip.y-start.y,tip.x-start.x)
 const r=clamp(distance(start,tip)+28,72,116)
 const point=(a:number,d:number)=>({x:clamp(start.x+Math.cos(a)*d,36,w-36),
  y:clamp(start.y+Math.sin(a)*d,22,h-22)})
 let best=point(angle,r),score=Infinity
 for(const offset of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6]){
  const p=point(angle+offset*Math.PI/6,r)
  const overlap=marks.some(m=>Math.abs(m.tag.x-p.x)<70&&Math.abs(m.tag.y-p.y)<44&&distance(m.tag,p)<67)
  // Near a wall keep an axial tag in the available margin before
  // deflecting it toward the incoming pipe or the other choices.
  const cost=(overlap?1000:0)+Math.max(0,30-distance(start,p))*5+Math.abs(offset)*18
  if(cost<score){best=p;score=cost}
  if(!cost)break
 }
 return best
}
function visible(p:Pixel,w:number,h:number){
 return p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h
}
export function layout(routes:Routes,project:Project,w:number,h:number):Layout|undefined{
 if(!routes||Math.min(w,h)<90)return
 const start=pixel(project,routes.origin,w,h)
 if(!start||!visible(start,w,h))return
 const marks:Mark[]=[]
 for(const path of routes.paths){
  const b=pixel(project,path.end,w,h)
  if(!b)continue
  const tip=clampToView(start,b,w,h)
  const tag=tagFor(start,tip,w,h,marks)
  marks.push({...path,tip,tag})
 }
 return {start,marks}
}
export function planLayout(routes:Routes,u:number,w:number,d:number,width:number,height:number,ox=0,oz=0){
 const scale=Math.min(width/(w+76),height/(d+76))
 return layout(routes,([x,,z])=>[.5+(x*u-ox-w/2)*scale/width,.5+(z*u-oz-d/2)*scale/height],width,height)
}
function segmentDistance(p:Pixel,a:Pixel,b:Pixel){
 const x=b.x-a.x,y=b.y-a.y
 const t=clamp(((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1),0,1)
 return Math.hypot(p.x-a.x-t*x,p.y-a.y-t*y)
}
export function hitGuide(view:Layout|undefined,x:number,y:number){
 if(!view)return
 const p={x,y},a=view.start
 const chip=view.marks.find(m=>Math.abs(m.tag.x-x)<=34&&Math.abs(m.tag.y-y)<=22)
 if(chip)return chip.way
 if(distance(a,p)<9)return
 let nearest=15,way:string|undefined
 for(const m of view.marks){
  const d=Math.min(segmentDistance(p,a,m.tip),segmentDistance(p,m.tip,m.tag))
  if(d<nearest){nearest=d;way=m.way}
 }
 return way
}
