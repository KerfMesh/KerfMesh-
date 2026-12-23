import {balance} from '../../sdk/stability'
import type {Item} from './design'
import type {Direction} from './push'

export function loadCase(p:Item,travel:number,direction?:Direction){
 const cabinet=p.kind==='Cabinet',massKg=p.mass+(p.load??0)
 const comZ=cabinet?(4+(p.load??0))*travel/massKg:0
 const forceX=direction==='Left'?-p.pushForce:direction==='Right'?p.pushForce:0
 const forceZ=direction==='Back'?-p.pushForce:direction==='Front'?p.pushForce:0
 const spanX=p.width-2*p.insetMm/1000,spanZ=p.depth-2*p.insetMm/1000
 const heightM=p.height*p.forceHeight/100
 const result=balance({massKg,gravityMps2:9.80665,spanX,spanZ,yawRad:p.rotation*Math.PI/180,
  comX:0,comZ,forceX,forceZ,heightM,friction:.45})
 return {...result,comZ,heightM,spanX,spanZ}
}
