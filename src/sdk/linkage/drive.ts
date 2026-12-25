import {Quaternion,Vector3 as V} from 'three'
import type {Sweep} from './sweep'
import type {XYZ} from '../contracts'
export type Load={gravity:XYZ;force:XYZ;torque:number;density:number;damping:number;thrust:number;target?:number;offsetM?:XYZ}
export type MotionState={q:number;speed:number}
export function location(s:Sweep,q:number){
 const row=Math.max(0,Math.min((q-s.low)/s.dq,s.values.length/s.cols-1))
 const i=Math.min(Math.floor(row),s.values.length/s.cols-2)
 return {i,t:row-i}
}
export function reading(s:Sweep,q:number,k:number){
 const {i,t}=location(s,q),a=i*s.cols+k
 return s.values[a]*(1-t)+s.values[a+s.cols]*t
}
// Virtual work of a world force at a fixed point on any moving occurrence.
// Offsets are in the imported orientation relative to its mass centre.
function forceWork(s:Sweep,q:number,l:Load){
 if(!l.force.some(Boolean))return 0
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
/** Lagrange equation for the surviving coordinate, including changing inertia. */
export function response(s:Sweep,x:MotionState,l:Load){
 const v=(k:number)=>reading(s,x.q,k)
 const gravity=l.density*l.gravity.reduce((t,g,i)=>t+g*v(2+i),0)
 const applied=forceWork(s,x.q,l)+(s.slide?l.thrust:l.torque)
 const inertia=l.density*v(0)
 const acceleration=(applied+gravity-l.damping*x.speed-.5*l.density*v(1)*x.speed**2)/inertia
 return {acceleration,inertia,gravity,applied}
}
function wrap(s:Sweep,q:number){
 return s.cycle?((q%s.high)+s.high)%s.high:Math.min(s.high,Math.max(s.low,q))
}
function validate(l:Load,dt:number){
 if(!(dt>0&&dt<=1/60&&l.density>0&&l.damping>=0))throw Error('Invalid drive settings')
}
export function advance(s:Sweep,x:MotionState,l:Load,dt=1/240){
 validate(l,dt)
 const {q,speed}=x
 const rate=(angle:number,w:number)=>response(s,{q:wrap(s,angle),speed:w},l).acceleration
 const a=rate(q,speed),v=speed+a*dt/2
 const b=rate(q+speed*dt/2,v),u=speed+b*dt/2
 const c=rate(q+v*dt/2,u),z=speed+c*dt
 const d=rate(q+u*dt,z)
 const next=q+dt*(speed+2*v+2*u+z)/6,w=speed+dt*(a+2*b+2*c+d)/6
 if(!Number.isFinite(next+w)||Math.abs(w)>(s.slide?20:300))throw Error('Drive outside preview limits. Reduce load or increase density.')
 const stopped=!s.cycle&&(next<s.low||next>s.high)
 return {q:wrap(s,next),speed:stopped?0:w,stopped}
}
