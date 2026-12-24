import {reviewInputs,type ReviewResult} from './review'
import type {ReviewDraft} from './review-package'

export type Receipt={
 format:'km.review-receipt';version:1;geometry:string;revision:string
 pair:readonly [string,string];limits:ReviewResult['limits'];extentMM:number;gapMM:number
 status:ReviewResult['clearance']['status'];elapsedSeconds:number;packageHash:string
}
type Handoff=ReviewDraft&{geometry:string;extentMM:number;gapMM:number;status:string}
async function hashPackage(data:Handoff){
 // Normalize field order after validation so whitespace and JSON key order are immaterial.
 const {eyeM,targetM,halfSpanM,zoom}=data.camera
 const cut=data.cut
 const {axis,nominalMM,toleranceMM,minimumMM}=data.limits
 const key=[data.geometry,data.revision,data.pair,data.hidden,data.comment,eyeM,targetM,halfSpanM,zoom,
  cut&&[cut.axis,cut.fraction,cut.flipped,cut.fill],axis,nominalMM,toleranceMM,minimumMM,data.extentMM,data.gapMM,data.status]
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(key)))
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
}
function amount(v:number){
 if(!Number.isFinite(v)||v<0||v>1e12)throw Error('Invalid receipt measurement or duration.')
 return v
}
export async function receipt(data:Handoff,result:ReviewResult,seconds:number):Promise<Receipt>{
 const {extentMM}=result.dimension,{status,gapMM}=result.clearance
 if(Math.abs(extentMM-data.extentMM)>1e-6||Math.abs(gapMM-data.gapMM)>1e-6||status!==data.status)
  throw Error('Measurements have changed. Repeat the check.')
 return {format:'km.review-receipt',version:1,geometry:data.geometry,revision:data.revision,pair:[...data.pair] as [string,string],
  packageHash:await hashPackage(data),limits:reviewInputs(result.limits),elapsedSeconds:amount(seconds),
  extentMM:amount(extentMM),gapMM:amount(gapMM),status}
}
function limitsMatch(a:Receipt,b:Receipt){
 const l=reviewInputs(b.limits)
 return (['axis','nominalMM','toleranceMM','minimumMM'] as const).every(k=>a.limits[k]===l[k])
}
export function compareReceipts(local:Receipt,text:string){
 if(text.length>16000)throw Error('Receipt too large.')
 const remote=JSON.parse(text) as Receipt
 if(remote?.format!==local.format||remote.version!==1||remote.packageHash!==local.packageHash||
  remote.geometry!==local.geometry||remote.revision!==local.revision||remote.status!==local.status||
  JSON.stringify(remote.pair)!==JSON.stringify(local.pair)||!limitsMatch(local,remote))
  throw Error('Different review package, revision or measurement limits.')
 const extentDeltaMm=amount(remote.extentMM)-local.extentMM,gapDeltaMm=amount(remote.gapMM)-local.gapMM
 return {extentDeltaMm,gapDeltaMm,seconds:amount(remote.elapsedSeconds),timeDeltaS:remote.elapsedSeconds-local.elapsedSeconds,
  agree:Math.max(Math.abs(extentDeltaMm),Math.abs(gapDeltaMm))<=1e-6}
}
