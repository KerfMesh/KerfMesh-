import {Quaternion,Vector3 as V} from 'three'
import type {Sweep} from './sweep'
import type {XYZ} from '../contracts'
import {balance} from './travel-data'
export type Load={friction?:number;drag?:number;gravity:XYZ;force:XYZ;torque:number;density:number;damping:number;thrust:number;target?:number;offsetM?:XYZ}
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
function resistance(l:Load,w:number){
 return l.damping*w+(l.friction??0)*Math.tanh(w/.05)+(l.drag??0)*w*Math.abs(w)
}
function worldForce(s:Sweep,q:number,l:Load){
 const end=forceWork(s,q,l)
 if(!s.progress||!s.previous)return end
 return end*s.progress.u+forceWork(s.previous,q,l)*(1-s.progress.u)
}
function terms(s:Sweep,x:MotionState,l:Load){
 if(s.grid&&s.progress)return balance(s.grid,s.progress,x.q,x.speed,l.gravity,0)
 const v=(k:number)=>reading(s,x.q,k)
 return {mass:v(0),g:l.gravity.reduce((t,g,i)=>t+g*v(2+i),0),bias:.5*v(1)*x.speed**2}
}
/** During travel the worker table includes changing inertia, mixed velocities
 * and imposed acceleration. At rest use the full resolution shaft sweep. */
export function response(s:Sweep,x:MotionState,l:Load){
 const {mass,g,bias}=terms(s,x,l)
 const gravity=l.density*g,inertia=l.density*mass
 const applied=worldForce(s,x.q,l)+(s.slide?l.thrust:l.torque)
 const loss=resistance(l,x.speed)
 const acceleration=(applied+gravity-loss-l.density*bias)/inertia
 return {acceleration,inertia,gravity,applied,loss}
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
 return s.cycle?((q%s.high)+s.high)%s.high:Math.min(s.high,Math.max(s.low,q))
}
function validate(l:Load,dt:number){
 if(!(dt>0&&dt<=1/60&&l.density>0&&l.damping>=0&&(l.drag??0)>=0&&(l.friction??0)>=0))throw Error('Invalid drive settings')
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
