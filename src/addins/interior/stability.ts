import {balance} from '../../sdk/stability'
import type {Item} from './design'
import type {Direction} from './push'

import {envelope,equilibrium} from '../../sdk/support'
export function supportData(p:Item,travel:number,direction?:Direction){
 const cabinet=p.kind==='Cabinet',massKg=p.mass+(p.load??0)
 const comX=p.offsetX/1000,comZ=p.offsetZ/1000+(cabinet?(4+(p.load??0))*travel/massKg:0)
 const forceX=direction==='Left'?-p.pushForce:direction==='Right'?p.pushForce:0
 const forceZ=direction==='Back'?-p.pushForce:direction==='Front'?p.pushForce:0
 const spanX=p.width-2*p.insetMm/1000,spanZ=p.depth-2*p.insetMm/1000
 const heightM=p.height*p.forceHeight/100
 return {massKg,gravityMps2:9.80665,spanX,spanZ,yawRad:p.rotation*Math.PI/180,
  comX,comZ,forceX,forceZ,heightM,friction:p.friction}
}
export function loadCase(p:Item,travel:number,direction?:Direction){
 const s=supportData(p,travel,direction)
 const {comZ,heightM,spanX,spanZ}=s
 const result=balance(s)
 return {...result,comZ,heightM,spanX,spanZ}
}

export function compareLoads(p:Item,travel:number){
 return ([undefined,'Left','Right','Back','Front'] as const).map(direction=>{
  const r=loadCase(p,travel,direction)
  return {direction:direction??'Weight',force:direction?p.pushForce:0,edgeMm:r.margin*1000,
   frictionN:r.frictionMargin,status:r.status,slips:r.frictionMargin<0}
 })
}
export function loadReport(p:Item,travel:number){
 return [['Component','Travel mm','Mass kg','Payload kg','Friction','Offset X mm','Offset Z mm','Push height %','Direction','Force N','Edge margin mm','Friction margin N','Support','Sliding demand'],
  ...compareLoads(p,travel).map(r=>[p.kind,travel*1000,p.mass,p.load??0,p.friction,p.offsetX,p.offsetZ,p.forceHeight,r.direction,r.force,
   r.edgeMm.toFixed(3),r.frictionN.toFixed(3),r.status,r.slips?'Exceeds friction':'Within friction'])]
  .map(row=>row.join(',')).join('\r\n')
}

export function diagnose(p:Item){
 const input=supportData(p,0)
 const closed=envelope(input,p.pushForce)
 const travel=p.kind==='Cabinet'?Array.from({length:5},(_,i)=>{
  const travelM=(p.depth-.05)*.8*i/4
  return {travelM,...envelope(supportData(p,travelM),p.pushForce).weakest}
 }):[]
 const checks=(['Front','Back','Left','Right'] as const).map(direction=>({direction,...equilibrium(supportData(p,0,direction))}))
 return {version:1,id:p.id,component:p.kind,input,forceN:p.pushForce,closed,checks,travel,
  assumptions:{source:'Component inputs, illustrative defaults or local edits',finish:p.finish,payloadKg:p.load??0,
   contact:'Uniform floor friction, unanchored. No strength or impact rating.',angles:'Degrees from +X toward +Z'}}
}
