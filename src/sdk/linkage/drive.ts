import {driveBalance,stepCoordinate} from '../../lib/physics/mechanism'
import {Quaternion,Vector3 as V} from 'three'
import type {Sweep} from './sweep'
import type {XYZ} from '../contracts'
import {bladeLoads,travelPitch,type BladeModel} from './blades'
import {crossing,type ContactMap} from './impact'
import {balance} from './travel-data'
export type Load={contact?:ContactMap;blades?:BladeModel;friction?:number;drag?:number;gravity:XYZ;force:XYZ;torque:number;density:number;damping:number;thrust:number;target?:number;offsetM?:XYZ}
export type MotionState={q:number;speed:number}
export function location(s:Sweep,q:number){
 const row=Math.max(0,Math.min((q-s.low)/s.dq,s.values.length/s.cols-1))
 const i=Math.min(Math.floor(row),s.values.length/s.cols-2)
 return {i,t:row-i}
}
export function reading(s:Sweep,q:number,k:number){
 if(s.exact&&k>=8&&k<8+s.followers.length)return s.exact(q).angles[k-8]
 const {i,t}=location(s,q),a=i*s.cols+k
 return s.values[a]*(1-t)+s.values[a+s.cols]*t
}
// Virtual work of a world force at a fixed point on any moving occurrence.
// Offsets are in the imported orientation relative to its mass centre.
function forceWork(s:Sweep,q:number,l:Load){
 if(!l.force[0]&&!l.force[1]&&!l.force[2])return 0
 const member=s.members.indexOf(l.target??s.driver)
 if(member<0)throw Error('Choose a moving body for the load')
 const col=8+s.followers.length+6*member
 const vector=(k:number)=>new V(...[0,1,2].map(j=>reading(s,q,col+k+j)))
 const v=vector(0)
 if(l.offsetM?.some(Boolean)){
  const {i,t}=location(s,q),a=i*s.stride+7*member
  const rotation=new Quaternion().fromArray(s.transforms,a).slerp(new Quaternion().fromArray(s.transforms,a+s.stride),t)
  v.add(vector(3).cross(new V(...l.offsetM)).applyQuaternion(rotation))
 }
 return v.dot(new V(...l.force))
}
function resistance(l:Load,w:number){
 return l.damping*w+(l.drag??0)*w*Math.abs(w)
}
function worldForce(s:Sweep,q:number,l:Load){
 const end=forceWork(s,q,l)
 if(!s.progress||!s.previous)return end
 return end*s.progress.u+forceWork(s.previous,q,l)*(1-s.progress.u)
}
function terms(s:Sweep,x:MotionState,l:Load){
 if(s.grid&&s.progress)return balance(s.grid,s.progress,x.q,x.speed,l.gravity,0)
 // All five terms share one interval. Avoid five lookups per RK stage.
 const {i,t}=location(s,x.q),a=i*s.cols,b=a+s.cols
 const v=(k:number)=>s.values[a+k]*(1-t)+s.values[b+k]*t
 return {mass:v(0),g:l.gravity[0]*v(2)+l.gravity[1]*v(3)+l.gravity[2]*v(4),bias:.5*v(1)*x.speed**2}
}
/** During travel the worker table includes changing inertia, mixed velocities
 * and imposed acceleration. At rest use the full resolution shaft sweep. */
export function response(s:Sweep,x:MotionState,l:Load){
 return dynamics(s,x,l,x.speed)
}
function dynamics(s:Sweep,x:MotionState,l:Load,direction:number){
 const {mass,g,bias}=terms(s,x,l)
 const gravity=l.density*g,inertia=l.density*mass
 const applied=worldForce(s,x.q,l)+(s.slide?l.thrust:l.torque)
 const aero=l.blades&&s.geometry?bladeLoads(l.blades,x.speed,s.followers.length,
  i=>s.progress&&s.grid?.pitch?travelPitch(s,x.q,i):reading(s,x.q,8+i)):undefined
 const drag=resistance(l,x.speed)-(aero?.torque??0)
 const {acceleration,loss,stalled}=driveBalance(applied,gravity,l.density*bias,inertia,drag,direction,l.friction)
 return {acceleration,inertia,gravity,applied,loss,aero,stalled:stalled&&!!l.friction}
}
export function reactionsAt(s:Sweep,x:MotionState,l:Load,held=false){
 const grid=s.grid
 if(!grid||l.force.some(Boolean))return
 const p=s.progress??{u:1,velocity:0,acceleration:0}
 const a=held?0:response(s,x,l).acceleration
 return [1,2,3].map(row=>{
  const {mass,g,bias}=balance(grid,p,x.q,held?0:x.speed,l.gravity,row)
  return (mass*a+bias-g)*l.density
 })
}
function wrap(s:Sweep,q:number){
 if(q>=s.low&&q<s.high)return q
 return s.cycle?((q%s.high)+s.high)%s.high:Math.min(s.high,Math.max(s.low,q))
}
function validate(l:Load,dt:number){
 if(!(dt>0&&dt<=1/60&&l.density>0&&l.damping>=0&&(l.drag??0)>=0&&(l.friction??0)>=0))throw Error('Invalid drive settings')
}
type Advance=MotionState&{stopped:boolean;impulse?:number;stalled?:boolean}
export function advance(s:Sweep,x:MotionState,l:Load,dt=1/240):Advance{
 validate(l,dt)
 if(l.contact&&l.contact.source!==s)throw Error('Contact analysis is stale. Rebuild it for this pose.')
 if(l.friction||(l.contact&&x.speed!==0))return checkReversal(s,x,l,dt)
 const rate=(q:number,speed:number)=>response(s,{q:wrap(s,q),speed},l).acceleration
 return accept(s,x,l,stepCoordinate(x,dt,rate))
}
function accept(s:Sweep,x:MotionState,l:Load,{q:next,speed:w}:MotionState):Advance{
 if(!Number.isFinite(next+w)||Math.abs(w)>(s.slide?20:300))throw Error('Drive outside preview limits. Reduce load or increase density.')
 if(l.contact){
  const impact=impactAt(s,x,l,l.contact,next,w)
  if(impact)return impact
 }
 const stopped=!s.cycle&&(next<s.low||next>s.high)
 return {q:wrap(s,next),speed:stopped?0:w,stopped}
}
// Solve one direction of dry sliding at a time. Letting the RK stages flip
// the friction sign can pump energy into a slowly coasting, unloaded shaft.
function checkReversal(s:Sweep,x:MotionState,l:Load,dt:number):Advance{
 const direction=Math.sign(x.speed||response(s,x,l).acceleration)
 if(!direction)return {...accept(s,x,l,x),stalled:true,stopped:true}
 const rate=(q:number,speed:number)=>dynamics(s,{q:wrap(s,q),speed},l,direction).acceleration
 const next=stepCoordinate(x,dt,rate)
 if(next.speed*direction>0)return accept(s,x,l,next)
 let lo=0,hi=dt
 for(let i=0;i<32;i++){
  const mid=(lo+hi)/2
  if(stepCoordinate(x,mid,rate).speed*direction>0)lo=mid
  else hi=mid
 }
 const halt=accept(s,x,l,{q:stepCoordinate(x,hi,rate).q,speed:0})
 if(halt.stopped||halt.impulse!==undefined)return halt
 if(response(s,halt,l).stalled)return {...halt,stalled:true,stopped:true}
 // The opposing torque can break static friction. Start the reverse leg
 // from rest and check contact again, preserving a hit before reversal.
 if(hi>=dt)return halt
 const reverse=(q:number,speed:number)=>response(s,{q:wrap(s,q),speed},l).acceleration
 return accept(s,halt,l,stepCoordinate(halt,dt-hi,reverse))
}

function impactAt(s:Sweep,{q,speed}:MotionState,l:Load,contact:ContactMap,next:number,w:number){
  const touch=crossing(contact,q,next)
  if(touch){
   const at=wrap(s,touch.hit),fraction=Math.max(0,Math.min(1,(touch.hit-q)/(next-q)))
   const incoming=Math.sqrt(speed*speed*(1-fraction)+w*w*fraction)
   const impactSpeed=Math.sign(next-q)*Math.abs(incoming)
   const bounce=-impactSpeed*contact.restitution
   const stopped=Math.abs(bounce)<1e-4
   const out=stopped?0:bounce
   const impulse=Math.abs((out-impactSpeed)*response(s,{q:at,speed:impactSpeed},l).inertia/touch.slope)
   return {q:at,speed:out,stopped,impulse}
  }
}
