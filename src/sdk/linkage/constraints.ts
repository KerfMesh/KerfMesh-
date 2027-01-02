import {Matrix4 as M,Vector3 as V,Quaternion} from 'three'
import {radial,sub,type Line} from './features'

export type Frame={moves:M[];angles:number[];error:number}
export type MechanismPlan={
 connections?:import('./audit').ConnectionMap
 geometry?:import('./spatial').Geometry
 controls?:{rods:number[];lengths:number[];tilt:number;strokes:import("./actuators").Strokes;residual:number}
 fixed?:{id:number;move:M}[]
 adjust?:(strokes:import('./actuators').Strokes)=>MechanismPlan
 label:string;axis:Line;driver:number;members:number[];followers:number[];rods:number[]
 anchored:number;notes:string[];slide?:boolean;travel?:number;solve:(q:number)=>Frame
}
export const point=(t:M,x:V)=>x.clone().applyMatrix4(t)
export const rotate=(l:Line,q:number)=>{
 const t=new M().makeRotationAxis(l.d,q)
 return t.setPosition(sub(l.p,point(t,l.p)))
}
export const align=(a:V,b:V,o:V,target=o)=>{
 const r=new M().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(a.clone().normalize(),b.clone().normalize()))
 return r.setPosition(sub(target,point(r,o)))
}
// Intersect a circular locus with a plane. Keep the assembled branch.
export function project(v:V,n:V,u:V,h:number,near=0){
 const a=u.dot(radial(v,n)),b=u.dot(n.clone().cross(v)),r=Math.hypot(a,b)
 const c=(h-n.dot(v)*u.dot(n))/r
 if(!Number.isFinite(c)||Math.abs(c)>1+1e-9)throw Error('Link cannot close at this position')
 const base=Math.atan2(b,a)-near,delta=Math.acos(Math.min(1,Math.max(-1,c)))
 const wrap=(q:number)=>Math.atan2(Math.sin(q),Math.cos(q))
 const x=wrap(base+delta),y=wrap(base-delta)
 return near+(Math.abs(x)<Math.abs(y)?x:y)
}
export const close=(v:V,n:V,u:V,length:number)=>project(v,n,u,(v.lengthSq()+u.lengthSq()-length**2)/2)
export function angle(a:V,b:V,d:V){
 return Math.atan2(a.clone().cross(b).dot(d),radial(a,d).dot(b))
}
export function state(size:number){
 const moves=Array.from({length:size},()=>new M())
 return {moves,put:(ids:number[],m:M)=>ids.forEach(i=>moves[i]=m)}
}
