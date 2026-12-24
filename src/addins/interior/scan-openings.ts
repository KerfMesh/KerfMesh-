import {faces,type Aperture} from '../../sdk/apertures'
import {validate,type Design} from './design'
import type {DraftRoom} from './reconstruct'
import type {Changes} from '../../sdk/studio'
const metric=(n:number)=>Math.round(n*1000)/1000

function validEvidence(a:Aperture){
 return faces.includes(a.face)&&[a.start,a.width,a.height,a.bottom].every(Number.isFinite)&&
   Number.isInteger(a.evidence)&&a.evidence>=1&&a.evidence<=5000
}
function checkHint(a:Aperture,r:Design['room']){
 const {face,start,width,height,bottom,evidence}=a
 const length=face==='Back'||face==='Front'?r.width:r.depth
 if(!validEvidence(a))throw Error('Invalid wall evidence.')
 if(start<.1||width<.5||bottom<0||height<.4||start+width>length-.095||bottom+height>r.height-.095)
  throw Error('Opening outside the room.')
 return {face,start,width,height,bottom,evidence}
}
export function readHints(data:unknown,r:Design['room']){
 if(data===undefined)return {}
 if(!Array.isArray(data)||data.length>32)throw Error('Invalid opening count.')
 return {hints:data.map(a=>checkHint(a,r))}
}
export function rotated(layout:DraftRoom){
 const {selectedHints,hints,...rest}=layout
 if(!hints)return rest
 return {...rest,hints:hints.map(a=>({...a,face:faces[(faces.indexOf(a.face)+1)%4]}))}
}
function doorCandidate(a:Aperture){
 return a.bottom===0&&a.width>=.6&&a.width<=1.5&&a.height>=1.8&&a.height<=3
}
export function suggestion(a:Aperture){
 if(doorCandidate(a))
  return {kind:'Door',target:'Back'} as const
 if(a.bottom>=.1&&a.bottom<=3&&a.height<=4&&a.width<=8)
  return {kind:'Window',target:'Left'} as const
}
export function selectHint(draft:DraftRoom,index:number):DraftRoom{
 const hints=draft.hints??[],chosen=draft.selectedHints??[]
 const a=hints[index],option=a&&suggestion(a)
 if(!option||option.target!==a.face)throw Error('Rotate the plan first.')
 const rest=chosen.filter(i=>hints[i].face!==a.face)
 return {...draft,selectedHints:chosen.includes(index)?rest:[...rest,index]}
}
function addReading(room:Design['room'],changes:Record<string,number>){
 const at=room.observations?.width?.at
 if(!at)throw Error('Scan measurement time is missing.')
 Object.assign(room,changes)
 for(const [key,metres] of Object.entries(changes)){
  room.observations![key]={source:'Depth scan',metres,at,quality:'approximate',uncertaintyM:null,referenceM:0}
 }
}
function requireSuggestion(a:Aperture,selected:Set<string>){
 if(!a||suggestion(a)?.target!==a.face||selected.has(a.face))throw Error('Incompatible opening selection.')
 selected.add(a.face)
}
export function applyHints(doc:Design,draft:DraftRoom){
 const chosen=draft.selectedHints??[]
 if(!chosen.length)return draft
 const r=structuredClone(draft.room)
 const {hints=[]}=readHints(draft.hints,r)
 const selected=new Set<string>()
 for(const index of chosen){
  const a=hints[index]
  requireSuggestion(a,selected)
  if(a.face==='Back')addReading(r,{doorWidth:a.width,doorHeight:a.height,doorRight:metric(r.width-a.start-a.width)})
  else addReading(r,{windowWidth:a.width,windowHeight:a.height,sill:a.bottom,windowBack:metric(r.depth-a.start-a.width)})
 }
 r.openings=true;r.buyOpenings=false
 r.openingType=selected.size===2?'Both':selected.has('Back')?'Door only':'Window only'
 validate({...doc,parts:draft.parts,room:r})
 return {...draft,room:r}
}
export function scanChanges(layout:DraftRoom|undefined,colour:boolean):Changes{
 const changes:Changes=colour?{'room.useColours':true}:{}
 if(!layout)return changes
 const r=layout.room
 for(const key of ['width','depth','height','openings','decor','openingType','buyOpenings'] as const)
  changes['room.'+key]=r[key]
 if(r.openings)for(const key of Object.keys(r.observations??{}))
  changes['room.'+key]=r.observations![key].metres
 return changes
}
export function line(a:Aperture,r:Design['room']){
 const u=a.start,v=a.start+a.width,w=r.width,d=r.depth
 switch(a.face){
  case 'Back':return 'M'+u+' .04H'+v
  case 'Left':return 'M.04 '+(d-u)+'V'+(d-v)
  case 'Front':return 'M'+(w-u)+' '+(d-.04)+'H'+(w-v)
  case 'Right':return 'M'+(w-.04)+' '+u+'V'+v
 }
}
