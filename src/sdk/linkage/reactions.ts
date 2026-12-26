// Worker-only inverse dynamics. q = shaft angle, u = coordinated stroke fraction.
// Project each body's material-point acceleration onto the four independent
// virtual displacements (q and the three individual length changes).
import type {Matrix4} from 'three'
import type {MechanismPlan} from './constraints'
import type {Strokes} from './actuators'
import type {Body} from './sweep'
import {intermediate,type Grid} from './travel-data'

type Matrices=Matrix4[]
function frame(plan:MechanismPlan,q:number,pitch?:Float32Array){
 const f=plan.solve(q)
 if(pitch) pitch.set(f.angles)
 if(!(f.error<1e-6))throw Error('An intermediate linkage cannot close.')
 for(const {id,move} of plan.fixed??[])f.moves[id]=move
 return f.moves
}
function material(bodies:Body[]){
 return bodies.map(({id,c,volume,weight,j})=>{
  // Central second moment C = tr(I)/2 Id - I. The last coordinate
  // of the affine derivative below is the velocity of the mass centre.
  const t=(j.xx+j.yy+j.zz)/2
  const moment=[t-j.xx,-j.xy,-j.xz,-j.xy,t-j.yy,-j.yz,-j.xz,-j.yz,t-j.zz]
  return {id,c,mass:volume*weight,moment:moment.map(v=>v*weight)}
 })
}
type Material=ReturnType<typeof material>
function derivative(bodies:Material,frames:Matrices[],weights:number[]){
 const out=new Float64Array(12*bodies.length)
 for(let n=0;n<bodies.length;n++){
  const {id,c}=bodies[n]
  for(let k=0;k<frames.length;k++){
   const e=frames[k][id].elements,f=weights[k]
   for(let i=0;i<3;i++){
    const a=12*n+4*i
    out[a]+=f*e[i];out[a+1]+=f*e[i+4];out[a+2]+=f*e[i+8]
    out[a+3]+=f*(e[i+12]+e[i]*c.x+e[i+4]*c.y+e[i+8]*c.z)
   }
  }
 }
 return out
}
function project(bodies:Material,jacobian:Float64Array,columns:Float64Array[]){
 const out=new Float64Array(8)
 for(let n=0;n<bodies.length;n++){
  const {moment:m,mass}=bodies[n]
  for(let i=0;i<3;i++){
   const a=12*n+4*i,x=jacobian[a],y=jacobian[a+1],z=jacobian[a+2]
   const dx=x*m[0]+y*m[1]+z*m[2],dy=x*m[3]+y*m[4]+z*m[5],dz=x*m[6]+y*m[7]+z*m[8]
   const v=mass*jacobian[a+3]
   for(let j=0;j<columns.length;j++){
    const d=columns[j]
    out[j]+=dx*d[a]+dy*d[a+1]+dz*d[a+2]+v*d[a+3]
   }
   out[5+i]+=v
  }
 }
 return out
}
const dq=.0003,du=.002,dl=.000001
function perturb(plan:MechanismPlan,s:Strokes,i:number){
 const change=(h:number)=>{
  const x:[number,number,number]=[...s];x[i]+=h
  return plan.adjust!(x)
 }
 const lo=s[i]<=-.005+dl?0:-dl,hi=s[i]>=.005-dl?0:dl
 return {left:change(lo),right:change(hi),width:hi-lo}
}
function neighborhood(plan:MechanismPlan,from:Strokes,to:Strokes,u:number,held:boolean){
 const at=(v:number)=>plan.adjust!(intermediate(from,to,v))
 const a=at(u),legs=[0,1,2].map(i=>perturb(plan,a.controls!.strokes,i))
 const step=u===1?-du:du
 // One-sided stencil in u avoids sampling beyond the permitted stroke range.
 const b=held?a:at(u+step),c=held?a:at(u+step*2)
 return {a,b,c,legs,step,held}
}
function node(bodies:Material,near:ReturnType<typeof neighborhood>,q:number,pitch:Float32Array){
 const {a,b,c,legs,step:h,held}=near
 const at=frame(a,q,pitch),left=frame(a,q-dq),right=frame(a,q+dq)
 const d=(frames:Matrices[],scale:number[],den:number)=>derivative(bodies,frames,scale.map(x=>x/den))
 const shaft=d([right,left],[1,-1],2*dq)
 const curvature=d([right,at,left],[1,-2,1],dq*dq)
 const zero=new Float64Array(shaft.length)
 let along=zero,cross=zero,second=zero
 if(!held){
  const mid=frame(b,q),far=frame(c,q)
  along=d([at,mid,far],[-3,4,-1],2*h)
  second=d([at,mid,far],[1,-2,1],h*h)
  cross=d([frame(b,q+dq),frame(b,q-dq),right,left],[1,-1,-1,1],2*dq*h)
 }
 const columns=[shaft,along,curvature,cross,second]
 const rows=[project(bodies,shaft,columns)]
 for(const leg of legs){
  const j=d([frame(leg.right,q),frame(leg.left,q)],[1,-1],leg.width)
  rows.push(project(bodies,j,columns))
 }
 if(!(rows[0][0]>0))throw Error('Singular shaft response.')
 return {at,rows}
}
function continuous(a:Matrices,b:Matrices){
 for(let i=0;i<a.length;i++){
  const x=a[i].elements,y=b[i].elements
  let trace=0
  for(let j=0;j<12;j++)if(j%4!==3)trace+=x[j]*y[j]
  if(trace<2.75)throw Error('Intermediate linkage changed branch. Reduce stroke.')
 }
}
export function reactions(plan:MechanismPlan,bodies:Body[],from:Strokes):Grid{
 const to=plan.controls!.strokes
 const count=48,steps=from.every((v,i)=>v===to[i])?0:8
 const values=new Float64Array((steps+1)*count*32),parts=material(bodies)
 const n=plan.followers.length,pitch=new Float32Array((steps+1)*count*n)
 const prior:Matrices[]=[]
 for(let i=0;i<=steps;i++){
  const near=neighborhood(plan,from,to,steps?i/steps:1,!steps)
  for(let j=0;j<count;j++){
   const {rows,at}=node(parts,near,j*2*Math.PI/count,pitch.subarray((i*count+j)*n,(i*count+j+1)*n))
   if(i)continuous(prior[j],at)
   if(j)continuous(prior[j-1],at)
   prior[j]=at
   rows.forEach((row,k)=>values.set(row,32*(i*count+j)+8*k))
  }
  continuous(prior[count-1],prior[0])
 }
 if(!values.every(Number.isFinite))throw Error('Invalid actuator response.')
 return {steps,count,values,from,to,pitch}
}
