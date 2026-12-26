import type {Sweep} from './sweep'

// Constant-chord, axial-flow blade elements. Positive pitch is relative to
// the imported grip. Assume a symmetric section mirrored for reverse drive.
// Axial inflow = lambda * tip speed. Cache the speed-independent factors.
export type BladeInput={
 rootM:number;radiusM:number;chordM:number;airKgM3:number;collectiveRad:number;inflowRatio:number
}
const cap=1.2,slope=2*Math.PI
export function bladeModel(input:BladeInput){
 const {rootM,radiusM,chordM,airKgM3,collectiveRad,inflowRatio}=input
 if(!Object.values(input).every(Number.isFinite)||!(rootM>=0&&radiusM>rootM&&chordM>0&&airKgM3>0&&
    Math.abs(collectiveRad)<=Math.PI/2&&inflowRatio>=0&&inflowRatio<=1))throw Error('Check blade radii, chord, pitch and air settings.')
 const n=8,dr=(radiusM-rootM)/n,wind=inflowRatio*radiusM
 const strips=Array.from({length:n},(_,i)=>{
  const r=rootM+(i+.5)*dr,h=Math.hypot(r,wind)
  const scale=.5*airKgM3*chordM*dr*h
  return {phi:Math.atan2(wind,r),along:scale*r,normal:scale*wind,r}
 })
 const induced=chordM/(Math.PI*.8*(radiusM-rootM))
 // Between adjacent lift caps each strip is exactly quadratic in pitch.
 // Sum the eight polynomials once when the user changes the blade setup.
 const edges=[...new Set(strips.flatMap(({phi})=>[phi-cap/slope,phi+cap/slope]))].sort((a,b)=>a-b)
 edges.push(Infinity)
 const table=edges.map((hi,j)=>{
  const beta=j===0?hi-1:hi===Infinity?edges[j-1]+1:(hi+edges[j-1])/2
  let t0=0,t1=0,t2=0,q0=0,q1=0,q2=0,limited=false
  for(const {phi,along,normal,r} of strips){
   const cl=slope*(beta-phi),capped=Math.abs(cl)>=cap
   limited||=capped
   const a=capped?0:slope,b=capped?Math.sign(cl)*cap:-phi*slope
   const c=.012+induced*b*b,d=2*induced*a*b,e=induced*a*a
   t0+=along*b-normal*c;t1+=along*a-normal*d;t2-=normal*e
   q0+=r*(along*c+normal*b);q1+=r*(along*d+normal*a);q2+=r*along*e
  }
  return {hi,t0,t1,t2,q0,q1,q2,limited}
 })
 return {table,collectiveRad,induced}
}
export type BladeModel=ReturnType<typeof bladeModel>
export function bladeLoads(model:BladeModel,w:number,count:number,pitch:(i:number)=>number){
 let thrust=0,torque=0,limited=false
 for(let i=0;i<count;i++){
  const beta=model.collectiveRad+pitch(i)
  let lo=0,hi=model.table.length-1
  while(lo<hi){
   const mid=(lo+hi)>>1
   if(beta<=model.table[mid].hi)hi=mid
   else lo=mid+1
  }
  const row=model.table[lo]
  thrust+=row.t0+beta*(row.t1+beta*row.t2)
  torque+=row.q0+beta*(row.q1+beta*row.q2)
  limited||=row.limited
 }
 return {thrust:thrust*w*w,torque:-torque*w*Math.abs(w),limited}
}
// During travel, sample the worker's local pitch table. Never rebuild a
// spatial linkage from inside an integration stage.
export function travelPitch(s:Sweep,q:number,k:number){
 const g=s.grid!,n=s.followers.length
 const a=((q/(2*Math.PI))%1+1)%1*g.count,j=Math.floor(a),f=a-j
 const u=s.progress!.u*g.steps,i=Math.floor(u),t=u-i
 const at=(row:number)=>g.pitch![(row*g.count+j%g.count)*n+k]*(1-f)+g.pitch![(row*g.count+(j+1)%g.count)*n+k]*f
 return at(i)*(1-t)+at(Math.min(i+1,g.steps))*t
}
