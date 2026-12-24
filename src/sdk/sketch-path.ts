import {ShapeUtils,Vector2} from 'three'
import type {SheetPoint as Point} from './sheet'

/** Edge i runs from vertex i to i+1. Cubic handles are offsets in sketch axes. */
export type SketchCurve={edge:number}&(
 {kind:'arc';sweepRad:number}|
 {kind:'cubic';from:Point;to:Point}
)
type Sketch={points:Point[];closed:boolean;curves?:SketchCurve[]}
const valid=(p:Point)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.max(Math.abs(p.x),Math.abs(p.y))<=100
function sampler(a:Point,b:Point,c:SketchCurve){
 if(c.kind==='arc'){
  const theta=c.sweepRad
  if(!Number.isFinite(theta)||Math.abs(theta)<1e-4||Math.abs(theta)>Math.PI)throw Error('Arc requires a signed sweep up to π radians')
  const f=.5/Math.tan(theta/2)
  const x=(a.x+b.x)/2-(b.y-a.y)*f,y=(a.y+b.y)/2+(b.x-a.x)*f
  return (t:number)=>{
   const cos=Math.cos(theta*t),sin=Math.sin(theta*t)
   return {x:x+(a.x-x)*cos-(a.y-y)*sin,y:y+(a.y-y)*cos+(a.x-x)*sin}
  }
 }
 if(c.kind!=='cubic'||!valid(c.from)||!valid(c.to))throw Error('Invalid spline handles')
 return (t:number)=>{
  const u=1-t
  const at=(k:'x'|'y')=>u**3*a[k]+3*u*u*t*(a[k]+c.from[k])+3*u*t*t*(b[k]+c.to[k])+t**3*b[k]
  return {x:at('x'),y:at('y')}
 }
}
const isCurveList=(v:unknown)=>Array.isArray(v)&&v.length<=32
function indexed(d:Sketch,last:number){
 const curves=new Map<number,SketchCurve>()
 if(d.curves!==undefined&&!isCurveList(d.curves))throw Error('Invalid curves')
 for(const c of d.curves??[]){
  if(!Number.isInteger(c.edge)||c.edge<0||c.edge>=last||curves.has(c.edge))throw Error('Invalid edge reference')
  curves.set(c.edge,c)
 }
 return curves
}
function validCount(n:number){return Number.isInteger(n)&&n>=4&&n<=128}
/** Bounded mesh approximation only. Keep exact commands for regeneration. */
export function sketchPath(d:Sketch,segments=24){
 if(!validCount(segments)||d.points.length>128)throw Error('Invalid sampling budget')
 const last=d.points.length-(d.closed?0:1)
 const curves=indexed(d,last)
 const points:Point[]=[],edges:number[]=[]
 for(const [i,a] of d.points.entries()){
  points.push({...a})
  if(i>=last)break
  edges.push(i)
  const c=curves.get(i)
  if(!c)continue
  const at=sampler(a,d.points[(i+1)%d.points.length],c)
  for(let j=1;j<segments;j++){points.push(at(j/segments));edges.push(i)}
 }
 if(!points.every(valid))throw Error('Sketch out of range')
 return {points,edges}
}
const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
const eps=1e-12
function overlap(a:number,b:number,c:number,d:number){
 return Math.max(a,b)+eps>=Math.min(c,d)&&Math.max(c,d)+eps>=Math.min(a,b)
}
function straddle(a:Point,b:Point,c:Point,d:Point){
 const x=cross(a,b,c),y=cross(a,b,d)
 return Math.min(x,y)<=eps&&Math.max(x,y)>=-eps
}
function intersects(a:Point,b:Point,c:Point,d:Point){
 return overlap(a.x,b.x,c.x,d.x)&&overlap(a.y,b.y,c.y,d.y)&&straddle(a,b,c,d)&&straddle(c,d,a,b)
}
function simple(p:Point[]){
 const n=p.length
 if(n<3)throw Error('At least three points required')
 for(let i=0;i<n;i++){
  const a=p[i],b=p[(i+1)%n]
  if(Math.abs(cross(a,b,p[(i+2)%n]))<=eps)throw Error('Duplicate or collinear edge')
  for(let j=i+2;j<n;j++){
   if(j===n-1&&i===0)continue
   if(intersects(a,b,p[j],p[(j+1)%n]))throw Error('Crossing sketch edges')
  }
 }
}
/** One simple loop. Reject missing or inverted triangles before issuing a mesh. */
export function triangulateSketch(p:Point[]){
 simple(p)
 const ring=p.map(a=>new Vector2(a.x,a.y))
 const area=ShapeUtils.area(ring)
 if(area<=eps)throw Error('Use a counterclockwise profile')
 const tris=ShapeUtils.triangulateShape(ring,[])
 let total=0
 for(const [a,b,c] of tris){
  const twice=cross(p[a],p[b],p[c])
  if(twice<=eps)throw Error('Degenerate sketch triangle')
  total+=twice/2
 }
 if(tris.length!==p.length-2||Math.abs(total-area)>1e-9*Math.max(1,area))throw Error('Incomplete profile')
 return tris
}
