import type {DocumentAdapter} from './documents'
import type {SheetPoint} from './sheet'
export type Plane='XY'|'YZ'|'ZX'
export type Profile={id:string;plane:Plane;gridM:number;points:SheetPoint[];closed:boolean;
 rules:Rule[];features:Extrude[]}
export type Rule={kind:'horizontal'|'vertical'|'width'|'height';a:number;b:number;metres?:number}
type Extrude={id:string;depthM:number;count:number;pitchM:number}
type Command={type:'point';point:SheetPoint}|{type:'constrain';rule:Rule}|{type:'close'}|
 {type:'extrude';feature:Extrude}|{type:'dimension';index:number;metres:number}|{type:'remove';id:string}
const valid=(n:number)=>Number.isFinite(n)&&Math.abs(n)<=100
function checkRule(r:Rule,p:SheetPoint[]){
 if(!Number.isInteger(r.a)||!Number.isInteger(r.b)||!p[r.a]||!p[r.b]||r.a>=r.b||
   !['horizontal','vertical','width','height'].includes(r.kind))throw Error('Invalid constraint')
 const axis=r.kind==='vertical'||r.kind==='width'?'x':'y'
 const delta=r.kind==='width'||r.kind==='height'?r.metres!:0
 if(!valid(delta))throw Error('Missing dimension')
 return {axis,coordinate:p[r.a][axis]+delta} as const
}
function regenerate(d:Profile){
 const set=new Set<string>()
 for(const r of [...d.rules].sort((a,b)=>a.b-b.b)){
  const {axis,coordinate}=checkRule(r,d.points),key=axis+r.b
  if(set.has(key))throw Error('Conflicting constraint')
  set.add(key);d.points[r.b][axis]=coordinate
 }
}
const cross=(a:SheetPoint,b:SheetPoint,c:SheetPoint)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
function convex(p:SheetPoint[]){
 if(p.length<3)throw Error('At least three points required')
 for(let i=0;i<p.length;i++){
  const next=(i+1)%p.length
  for(let k=0;k<p.length;k++)if(k!==i&&k!==next&&cross(p[i],p[next],p[k])<=1e-10)
    throw Error('Use a convex counterclockwise profile without collinear edges')
 }
}
export const profileAdapter:DocumentAdapter<Profile,Command>={
 format:'kerfmesh.profile',version:1,
 validate(d){
  if(!d.id||!['XY','YZ','ZX'].includes(d.plane)||!valid(d.gridM)||d.gridM<1e-6||
    d.points.length>128||d.rules.length>256||d.features.length>16||
    d.points.some(p=>!valid(p.x)||!valid(p.y)))throw Error('Invalid sketch')
  const rebuilt=structuredClone(d)
  regenerate(rebuilt)
  if(rebuilt.points.some((p,i)=>p.x!==d.points[i].x||p.y!==d.points[i].y))throw Error('Unsatisfied constraint')
  if(d.closed)convex(d.points)
  if(new Set(d.features.map(f=>f.id)).size!==d.features.length)throw Error('Duplicate feature')
  for(const f of d.features)if(!d.closed||!f.id||!valid(f.depthM)||f.depthM<=0||!Number.isInteger(f.count)||
    f.count<1||f.count>32||!valid(f.pitchM)||f.count>1&&f.pitchM<=0)throw Error('Invalid extrusion')
 },
 apply(d,c){
  switch(c.type){
   case 'point':{
    if(d.closed)throw Error('Closed profile')
    const snap=(v:number)=>Math.round(v/d.gridM)*d.gridM
    d.points.push({x:snap(c.point.x),y:snap(c.point.y)});break
   }
   case 'constrain':d.rules.push(c.rule);regenerate(d);break
   case 'dimension':{
    const rule=d.rules[c.index]
    if(!rule||!['width','height'].includes(rule.kind))throw Error('Unknown dimension')
    rule.metres=c.metres;regenerate(d);break
   }
   case 'close':d.closed=true;break
   case 'extrude':d.features.push(c.feature);break
   case 'remove':{
    const i=d.features.findIndex(f=>f.id===c.id)
    if(i<0)throw Error('Feature unavailable')
    d.features.splice(i,1);break
   }
   default:throw Error('Unknown sketch command')
  }
 }
}
/** Stable face provenance by feature, occurrence and generating edge. Mesh only. */
export function extrusions(d:Profile){
 profileAdapter.validate(d)
 return d.features.flatMap(f=>Array.from({length:f.count},(_,index)=>{
  const p=d.points,n=p.length,id=JSON.stringify([d.id,f.id,index])
  const faces=new Map<string,number[]>()
  const vertex=(i:number)=>{
   const {x,y}=p[i%n],u=x+index*f.pitchM,v=y,w=i>=n?f.depthM:0
   return d.plane==='XY'?[u,v,w]:d.plane==='YZ'?[w,u,v]:[v,w,u]
  }
  function face(key:string,...indices:number[]){
   const data=faces.get(key)??[]
   for(const i of indices)data.push(...vertex(i))
   faces.set(key,data)
  }
  for(let i=1;i<n-1;i++){
   face('start',0,i+1,i);face('end',n,n+i,n+i+1)
  }
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   face('side-'+i,i,j,n+j,i,n+j,n+i)
  }
  return {id,faces,positions:new Float32Array([...faces.values()].flat())}
 }))
}
export function resolveFace(d:Profile,occurrence:string,face:string){
 const result=extrusions(d).find(p=>p.id===occurrence)?.faces.get(face)
 if(!result)throw Error('Reference invalidated')
 return result
}
