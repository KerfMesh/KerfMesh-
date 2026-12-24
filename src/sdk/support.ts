import {rotateXZ} from './space'
import {balance,type BaseStudy} from './stability'
export type Support=Omit<BaseStudy,'forceX'|'forceZ'>
function threshold(offset:number,span:number,axis:number,weight:number,height:number){
 const margin=span/2-Math.abs(offset)
 if(margin<=1e-10)return 0
 if(height===0||Math.abs(axis)<1e-12)return Infinity
 return (span/2-Math.sign(axis)*offset)*weight/(Math.abs(axis)*height)
}
/** Static onset only, directions in world plan from +X towards +Z. */
export function onset(s:Support,degrees:number){
 if(!Number.isFinite(degrees))throw Error('Invalid direction')
 const a=degrees*Math.PI/180
 const {weight}=balance({...s,forceX:0,forceZ:0})
 const v=rotateXZ(Math.cos(a),Math.sin(a),-s.yawRad)
 const x=threshold(s.comX,s.spanX,v.x,weight,s.heightM)
 const z=threshold(s.comZ,s.spanZ,v.z,weight,s.heightM)
 const tip=Math.min(x,z),slideN=weight*s.friction
 const limitN=Math.min(tip,slideN)
 const mode=tip===0?'Base edge':Math.abs(tip-slideN)<1e-8?'Combined':tip<slideN?'Tip':'Slide'
 return {degrees,tipN:Number.isFinite(tip)?tip:null,slideN,limitN,mode}
}
export function envelope(s:Support,forceN:number){
 if(!Number.isFinite(forceN)||forceN<0)throw Error('Invalid push')
 const axes=Array.from({length:4},(_,i)=>onset(s,(s.yawRad*180/Math.PI+i*90+360)%360))
 const weakest=axes.sort((a,b)=>a.limitN-b.limitN)[0]
 const cases=Array.from({length:36},(_,i)=>onset(s,i*10))
 return {cases,weakest,marginN:weakest.limitN-forceN}
}
export function equilibrium(s:BaseStudy){
 const {weight,across:x,along:z}=balance(s)
 const f=rotateXZ(s.forceX,s.forceZ,-s.yawRad)
 const axis=(reactions:typeof x,span:number,offset:number,force:number)=>({
  forceN:reactions.left+reactions.right-weight,
  momentNm:reactions.right*span-weight*(offset+span/2)-force*s.heightM,
  bothInContact:Math.min(reactions.left,reactions.right)>1e-9})
 return {x:axis(x,s.spanX,s.comX,f.x),z:axis(z,s.spanZ,s.comZ,f.z)}
}
