import {sketchPath,triangulateSketch,type SketchCurve} from './sketch-path'
export {sketchPath,type SketchCurve} from './sketch-path'
import type {DocumentAdapter} from './documents'
import type {SheetPoint} from './sheet'
export type Plane='XY'|'YZ'|'ZX'
export type Profile={id:string;plane:Plane;gridM:number;points:SheetPoint[];closed:boolean;
 curves?:SketchCurve[];rules:Rule[];features:Extrude[]}
export type Rule={kind:'horizontal'|'vertical'|'width'|'height';a:number;b:number;metres?:number}
type Extrude={id:string;depthM:number;count:number;pitchM:number}
export type ProfileCommand=
 {type:'plane';plane:Plane}|{type:'move';index:number;point:SheetPoint}|
 {type:'curve';curve:SketchCurve}|{type:'line';edge:number}|{type:'update';feature:Extrude}|
 {type:'point';point:SheetPoint}|{type:'constrain';rule:Rule}|{type:'close'}|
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
function snapped(d:Profile,p:SheetPoint){
 if(!valid(p.x)||!valid(p.y))throw Error('Invalid sketch point')
 const snap=(v:number)=>Math.round(v/d.gridM)*d.gridM
 return {x:snap(p.x),y:snap(p.y)}
}
function validateSketch(d:Profile){
 if(typeof d.closed!=='boolean'||!Array.isArray(d.points)||!Array.isArray(d.rules)||!Array.isArray(d.features))throw Error('Invalid sketch')
 const path=sketchPath(d)
 if(d.closed)triangulateSketch(path.points)
 const copies=d.features.reduce((n,f)=>n+f.count,0)
 if(copies*path.points.length>65536)throw Error('Pattern exceeds mesh budget')
}
function changeCurve(d:Profile,edge:number,c?:SketchCurve){
 const remaining=(d.curves??[]).filter(r=>r.edge!==edge)
 if(c)remaining.push(c)
 else if(remaining.length===(d.curves??[]).length)throw Error('Missing curve')
 d.curves=remaining
}
function checkFeatures(d:Profile){
  if(!d.closed&&d.features.length)throw Error('Open profile')
  if(new Set(d.features.map(f=>f.id)).size!==d.features.length)throw Error('Duplicate feature')
  for(const f of d.features)if(typeof f.id!=='string'||!f.id||!valid(f.depthM)||f.depthM<=0||!Number.isInteger(f.count)||
    f.count<1||f.count>32||!valid(f.pitchM)||f.count>1&&f.pitchM<=0)throw Error('Invalid extrusion')
}
export const profileAdapter:DocumentAdapter<Profile,ProfileCommand>={
 format:'kerfmesh.profile',version:2,
 migrate(value,from){
  const draft=value as Profile
  if(from!==1||!draft||draft.curves!==undefined)throw Error('Invalid legacy profile')
  return {...draft,curves:[]}
 },
 validate(d){
  if(typeof d.id!=='string'||!d.id||!['XY','YZ','ZX'].includes(d.plane)||!valid(d.gridM)||d.gridM<1e-6||
    d.points.length>128||d.rules.length>256||d.features.length>16||
    d.points.some(p=>!valid(p.x)||!valid(p.y)))throw Error('Invalid sketch')
  checkFeatures(d)
  const rebuilt=structuredClone(d)
  regenerate(rebuilt)
  if(rebuilt.points.some((p,i)=>Math.abs(p.x-d.points[i].x)>1e-12||Math.abs(p.y-d.points[i].y)>1e-12))throw Error('Unsatisfied constraint')
  validateSketch(d)
 },
 apply(d,c){
  switch(c.type){
   case 'point':{
    if(d.closed)throw Error('Closed profile')
    d.points.push(snapped(d,c.point));break
   }
   case 'curve':changeCurve(d,c.curve.edge,c.curve);break
   case 'line':changeCurve(d,c.edge);break
   case 'plane':d.plane=c.plane;break
   case 'move':{
    if(!Number.isInteger(c.index)||!d.points[c.index])throw Error('Missing sketch point')
    d.points[c.index]=snapped(d,c.point);regenerate(d);break
   }
   case 'update':{
    const i=d.features.findIndex(f=>f.id===c.feature.id)
    if(i<0)throw Error('Feature unavailable')
    d.features[i]=c.feature;break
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
 if(!d.features.length)return []
 const {points:p,edges}=sketchPath(d),caps=triangulateSketch(p)
 return d.features.flatMap(f=>Array.from({length:f.count},(_,index)=>{
  const n=p.length,id=JSON.stringify([d.id,f.id,index])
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
  for(const [a,b,c] of caps){
   face('start',a,c,b);face('end',n+a,n+b,n+c)
  }
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   face('side-'+edges[i],i,j,n+j,i,n+j,n+i)
  }
  return {id,faces,positions:new Float32Array([...faces.values()].flat())}
 }))
}
export function resolveFace(d:Profile,occurrence:string,face:string){
 const result=extrusions(d).find(p=>p.id===occurrence)?.faces.get(face)
 if(!result)throw Error('Reference invalidated')
 return result
}
