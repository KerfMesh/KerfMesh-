import {Matrix4 as M,Quaternion,Vector3 as V} from 'three'
import type {Tensor} from '../physics'
import type {TessellatedPart} from '../kernel'
import {checkDrive} from './audit'
import {point,type MechanismPlan,type Frame} from './constraints'
import {sub} from './features'

import {reactions} from './reactions'
import type {Strokes} from './actuators'
import type {Progress} from './travel-data'
export type Body={weight:number;id:number;c:V;volume:number;j:Tensor}
function body(part:TessellatedPart,id:number,weight:number):Body{
 const shape=part.massShape
 if(!shape?.inertiaM5||!(shape.volumeM3>0))throw Error('Part '+(id+1)+' needs a verified closed solid with inertia for dynamics.')
 if(!(weight>0&&Number.isFinite(weight)))throw Error('Invalid material density.')
 return {id,weight,c:new V(...shape.centerM),volume:shape.volumeM3,j:shape.inertiaM5}
}
function spin(before:M,after:M,h:number){
 const r=new Quaternion().setFromRotationMatrix(before).invert().multiply(new Quaternion().setFromRotationMatrix(after))
 return new V(r.x,r.y,r.z).multiplyScalar(Math.sign(r.w)/h)
}
function quadratic(j:Tensor,{x,y,z}:V){
 return j.xx*x*x+j.yy*y*y+j.zz*z*z+2*(j.xy*x*y+j.xz*x*z+j.yz*y*z)
}
function field(plan:MechanismPlan,bodies:Body[],q:number,h:number){
 const before=plan.solve(q-h),after=plan.solve(q+h),weight=new V(),drive=new V(),axes:number[]=[]
 let inertia=0
 for(const {id,c,volume,j,weight:factor} of bodies){
  const a=before.moves[id],b=after.moves[id]
  const velocity=sub(point(b,c),point(a,c)).multiplyScalar(.5/h)
  weight.addScaledVector(velocity,volume*factor)
  if(id===plan.driver)drive.copy(velocity)
  const omega=spin(a,b,h)
  axes.push(...velocity.toArray(),...omega.toArray())
  inertia+=factor*(volume*velocity.lengthSq()+quadratic(j,omega))
 }
 if(!Number.isFinite(inertia)||inertia<=0)throw Error('Singular moving mass')
 return [inertia,0,...weight.toArray(),...drive.toArray(),...axes]
}
function pack(frame:Frame,ids:number[]){
 const out=new Float32Array(ids.length*7)
 ids.forEach((id,j)=>{
  const move=frame.moves[id]
  new Quaternion().setFromRotationMatrix(move).toArray(out,j*7)
  new V().setFromMatrixPosition(move).toArray(out,j*7+4)
 })
 return out
}
function step(plan:MechanismPlan,bodies:Body[],q:number,h:number){
 const frame=plan.solve(q)
 if(!(frame.error<1e-6))throw Error('Joint closure exceeds 0.001 mm')
 const motion=pack(frame,plan.members)
 if(!motion.every(Number.isFinite))throw Error('Non-finite motion')
 return {motion,values:field(plan,bodies,q,h),angles:frame.angles,error:frame.error}
}
type Sample=ReturnType<typeof step>
function continuous(a:Sample,b:Sample){
 for(let j=0;j<a.motion.length;j+=7){
  let dot=0
  for(let i=j;i<j+4;i++)dot+=a.motion[i]*b.motion[i]
  if(Math.abs(dot)<.995)return false
 }
 return true
}
function extend(out:Sample[],plan:MechanismPlan,bodies:Body[],dq:number,count:number){
 for(let i=1;i<=count;i++){
  try{
   const next=step(plan,bodies,i*dq,Math.abs(dq)*.001)
   if(!continuous(out[out.length-1],next))return
   out.push(next)
  }catch{return} // only the connected, solved interval is playable
 }
}
function trajectory(plan:MechanismPlan,bodies:Body[]){
 const dq=plan.slide?plan.travel!/100:Math.PI/360
 const first=step(plan,bodies,0,dq*.001),right=[first],left=[first]
 extend(right,plan,bodies,dq,plan.slide?100:720)
 const cycle=!plan.slide&&right.length===721&&continuous(first,right[720])
 if(!cycle)extend(left,plan,bodies,-dq,plan.slide?100:Math.min(360,721-right.length))
 const low=-(left.length-1)*dq
 const rows=[...left.slice(1).reverse(),...right]
 if(rows.length<3)throw Error('Insufficient continuous travel. Try a different candidate.')
 differentiate(rows,cycle,dq)
 return {low,high:(right.length-1)*dq,dq,cycle,rows}
}
function differentiate(rows:Sample[],cycle:boolean,dq:number){
 for(let i=0;i<rows.length;i++){
  const prior=i===0&&cycle?rows.length-2:Math.max(0,i-1)
  const next=i===rows.length-1&&cycle?1:Math.min(rows.length-1,i+1)
  rows[i].values[1]=(rows[next].values[0]-rows[prior].values[0])/(dq*(prior===i||next===i?1:2))
 }
}
function loads(parts:readonly TessellatedPart[],plan:MechanismPlan,bodies:Body[],weights?:readonly number[],from?:Strokes){
 if(!plan.geometry||!plan.controls||!plan.fixed)return
 const lower=plan.fixed.map(({id})=>body(parts[id],id,weights?.[id]??1))
 return reactions(plan,[...bodies,...lower],from??plan.controls.strokes)
}
export function sweep(parts:readonly TessellatedPart[],plan:MechanismPlan,relativeDensities?:readonly number[],from?:Strokes){
 const isolated=checkDrive(parts,plan)
 const bodies=plan.members.map(i=>body(parts[i],i,relativeDensities?relativeDensities[i]:1))
 const {rows,...range}=trajectory(plan,bodies)
 const {driver,members,anchored,followers,rods,label}=plan
 const notes=plan.notes.slice()
 if(isolated.length)notes.unshift('No inferred connection to part '+isolated.map(i=>i+1).join(', ')+'. Held outside the drive.')
 const stride=members.length*7,cols=8+followers.length+6*members.length
 const transforms=new Float32Array(rows.length*stride),values=new Float64Array(rows.length*cols)
 rows.forEach((r,i)=>{transforms.set(r.motion,stride*i);values.set([...r.values.slice(0,8),...r.angles,...r.values.slice(8)],cols*i)})
 const identity=new M()
 const fixed=plan.fixed?.filter(({move})=>move.elements.some((x,i)=>Math.abs(x-identity.elements[i])>1e-12))
  .map(({id,move})=>({id,rotation:new Quaternion().setFromRotationMatrix(move).toArray(),
  position:new V().setFromMatrixPosition(move).toArray()}))
 const grid=loads(parts,plan,bodies,relativeDensities,from)
 return {...range,fixed,grid,geometry:plan.geometry,progress:undefined as Progress|undefined,
  exact:undefined as ((q:number)=>Frame)|undefined,controls:plan.controls,driver,members,anchored,followers,rods,label,notes,slide:!!plan.slide,
  origin:plan.axis.p.toArray(),axis:plan.axis.d.toArray(),stride,cols,transforms,values,
  residual:Math.max(plan.controls?.residual??0,...rows.map(r=>r.error)),volume:bodies.reduce((s,b)=>s+b.volume,0)}
}
export type Sweep=ReturnType<typeof sweep>&{previous?:ReturnType<typeof sweep>}
