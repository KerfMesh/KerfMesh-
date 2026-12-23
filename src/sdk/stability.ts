import {reactions} from './dynamics'
import {rotateXZ} from './space'
export type BaseStudy={
 massKg:number;gravityMps2:number;spanX:number;spanZ:number;yawRad:number
 comX:number;comZ:number;forceX:number;forceZ:number;heightM:number;friction:number
}
// Ideal planar support, no anchors. Balance the applied moment separately
// about each local axis. The two reaction pairs are projections of the same
// vertical load, not four independent corner loads.
export function balance(s:BaseStudy){
 const {massKg,gravityMps2,spanX,spanZ,yawRad,comX,comZ,forceX,forceZ,heightM,friction}=s
 if(![massKg,gravityMps2,spanX,spanZ,yawRad,comX,comZ,forceX,forceZ,heightM,friction].every(Number.isFinite)||
   Math.min(massKg,gravityMps2,spanX,spanZ)<=0||heightM<0||friction<0)throw Error('Invalid base study')
 const weight=massKg*gravityMps2,force=rotateXZ(forceX,forceZ,-yawRad)
 const loadX=comX+force.x*heightM/weight,loadZ=comZ+force.z*heightM/weight
 const across=reactions(weight,spanX,spanX/2+loadX)
 const along=reactions(weight,spanZ,spanZ/2+loadZ)
 const margin=Math.min(spanX/2-Math.abs(loadX),spanZ/2-Math.abs(loadZ))
 const frictionMargin=weight*friction-Math.hypot(forceX,forceZ)
 if(![across.left,across.right,along.left,along.right,margin,frictionMargin].every(Number.isFinite))throw Error('Study exceeds numeric range')
 return {weight,loadX,loadZ,margin,frictionMargin,across,along,
   status:margin< -1e-9?'outside':margin<=1e-9?'edge':'inside'}
}
