import {product} from './stock'
import {validate,make,presets,type Design,type Kind} from './design'
import {matchScan,turnScan} from './scan-file'
import {segment,type Project,type Hit} from '../../sdk/tracking'
import type {Point} from '../../sdk/survey'
import type {DraftRoom} from './reconstruct'

export function distanceLine(a:Point|undefined,b:Hit,project:Project,firstSpread?:number){
 const jitter=b.spreadM===undefined?'':' · Sample spread '+Math.ceil(b.spreadM*1000)+' mm'
 if(!a)return {label:'Ready to mark'+jitter,path:''}
 const {length,horizontal,rise,startMm,endMm}=segment({point:a,up:0,spreadM:firstSpread},b)
 const u=project(a),v=project(b.point)
 const xy=(q:number[])=>q.map(n=>Math.round(n*1000)).join(' ')
 const visible=(p?:number[])=>p?.every(n=>n>=0&&n<=1)
 const path=u&&v&&visible(u)&&visible(v)?'M'+xy(u)+'L'+xy(v):''
 const stats=startMm===null?jitter:' · Spread '+startMm+' / '+(endMm??'—')+' mm'
 const label='≈ '+length.toFixed(3)+' m · Horizontal '+horizontal.toFixed(3)+' m · Rise '+rise.toFixed(3)+' m'
 return {label:label+stats+' · Accuracy unknown'+(path?'':' · Endpoint out of view'),path}
}
export function correctKind(doc:Design,draft:DraftRoom,id:string,kind:string,turn=false){
 const d=structuredClone(draft),i=d.parts.findIndex(p=>p.id===id)
 if(i<0||!(Object.hasOwn(presets,kind)||product(kind)))throw Error('Unavailable object')
 const {width,height,depth,x,z,rotation,observations}=d.parts[i]
 const next={...make(kind as Kind,x,z,id),width,height,depth,rotation,existing:true,observations}
 if(turn){
  next.width=depth;next.depth=width;next.rotation=(rotation+90)%360
  if(observations){
   const {width:w,depth:b,...other}=observations
   next.observations={...other,...(w?{depth:w}:{}),...(b?{width:b}:{})}
  }
 }
 d.parts[i]=next
 validate({...doc,room:d.room,parts:d.parts})
 return d
}
function score(doc:Design,layout:DraftRoom){
 if((['width','height','depth'] as const).some(k=>Math.abs(doc.room[k]-layout.room[k])>.12))return 0
 const matches=new Set<string>()
 for(const part of layout.parts){
  const other=matchScan(doc,part)
  if(other&&Math.abs(part.width-other.width)<.1&&Math.abs(part.depth-other.depth)<.1)matches.add(other.id)
 }
 return matches.size
}
/** Offer only unique improvements anchored by two distinct existing items. */
export function bestAlignment(doc:Design,layout:DraftRoom){
 const tries=[]
 for(let degrees=0;degrees<360;degrees+=90){
  tries.push({layout,degrees,matches:score(doc,layout)})
  layout=turnScan(layout)
 }
 const [best,second]=tries.sort((a,b)=>b.matches-a.matches)
 if(best.degrees&&best.matches>=2&&best.matches>second.matches)return best
}
