import {Vector3 as V} from 'three'
import type {TessellatedPart} from '../kernel'

export type Line={p:V;d:V}
export type Bore=Line&{r:number;lo:number;hi:number}
export type Ball={p:V;r:number}
export type Item={id:number;part:TessellatedPart;bores:Bore[];balls:Ball[]}
export const sub=(a:V,b:V)=>a.clone().sub(b)
export const radial=(p:V,d:V)=>p.clone().addScaledVector(d,-d.dot(p))
export const gap=(l:Line,p:V)=>radial(sub(p,l.p),l.d).length()
export const parallel=(a:V,b:V)=>Math.abs(a.dot(b))>0.999999
export const same=(l:Line,b:Line)=>parallel(l.d,b.d)&&gap(l,b.p)<.00005
export const distance=(l:Bore,p:V)=>Math.max(l.lo-p.dot(l.d),p.dot(l.d)-l.hi,0)
export const at=(b:Bore)=>b.p.clone().addScaledVector(b.d,(b.lo+b.hi)/2)
function bound(b:Bore,xyz:Float32Array,t:number){
 for(let k=t*9;k<t*9+9;k+=3){
  const z=b.d.x*xyz[k]+b.d.y*xyz[k+1]+b.d.z*xyz[k+2]
  b.lo=Math.min(b.lo,z);b.hi=Math.max(b.hi,z)
 }
}
function cylinder(s:NonNullable<NonNullable<TessellatedPart['surfaces']>[number]>|null){
 if(s?.kind!=='cylinder')return
 const d=new V(...s.direction).normalize()
 const top=d.toArray().sort((a,b)=>Math.abs(b)-Math.abs(a))[0]
 if(top<0)d.negate()
 return {d,p:radial(new V(...s.originM),d),r:s.radiusM,lo:Infinity,hi:-Infinity}
}
export function features(part:TessellatedPart,id:number):Item{
 if(!part.surfaces||part.surfaces.length!==part.faceIds.length)throw Error('Missing STEP face geometry. Refresh and reopen the assembly.')
 const balls:Ball[]=[],bores:Bore[]=[],cs=part.surfaces.map(cylinder)
 for(const s of part.surfaces)if(s?.kind==='sphere'){
  const p=new V(...s.centerM)
  if(!balls.some(a=>a.p.distanceTo(p)<1e-6&&Math.abs(a.r-s.radiusM)<1e-6))balls.push({p,r:s.radiusM})
 }
 part.triangleFaces.forEach((i,t)=>{const b=cs[i];if(b)bound(b,part.positions,t)})
 for(const b of cs)if(b&&b.hi>b.lo){
  const a=bores.find(a=>same(a,b)&&Math.abs(a.r-b.r)<1e-6&&a.hi>=b.lo-.00001&&a.lo<=b.hi+.00001)
  if(a){a.lo=Math.min(a.lo,b.lo);a.hi=Math.max(a.hi,b.hi)}
  else bores.push(b)
 }
 return {id,part,bores,balls}
}
