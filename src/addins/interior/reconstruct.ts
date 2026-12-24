import {make,emptyRoom,fits,validate,type Item,type Design,type Kind} from './design'
import type {Aperture} from '../../sdk/apertures'
import type {Survey,Bounds} from '../../sdk/survey'
export type Palette={wallTone:string;floorTone:string}
export type DraftRoom={room:Design['room'];parts:Item[];skipped:number;hints?:Aperture[];selectedHints?:number[]}
function candidate(box:Bounds){
 const {width:w,depth:d,height:h,seat}=box
 let kind:Kind='Object',rotate=false
 if(seat&&h>=.65&&h<=1.4&&Math.max(w,d)<=1.1&&Math.min(w,d)>=.32)kind='Chair'
 else if(seat&&h>=.68&&h<=1.2&&Math.max(w,d)>=1.6&&Math.max(w,d)<=3.8&&Math.min(w,d)>=.79&&Math.min(w,d)<=1.45){
  kind='Sofa';rotate=w>d
 }else if(!seat&&h>=.3&&h<=.8&&w>=.65&&w<=3.5&&d>=.38&&d<=4)kind='Table'
 return {...make(kind,box.x,box.z),rotation:rotate?90:0,existing:true,
  width:rotate?d:w,depth:rotate?w:d,height:h}
}
function record(target:Item|Design['room'],at:number){
 target.observations={}
 for(const key of ['width','depth','height'] as const){
  target.observations[key]={source:'Depth scan',referenceM:0,at,metres:target[key],quality:'approximate',uncertaintyM:null}
 }
}
export function reconstruct(doc:Design,s:Survey):DraftRoom{
 if(!s.room||!s.floor||!s.ceiling||s.walls!==4||s.frames<12)throw Error('Scan all six surfaces before review.')
 const d=structuredClone(doc),{width,depth,height,objects}=s.room
 emptyRoom(d)
 const at=Date.now()
 Object.assign(d.room,{width,depth,height,openings:false,
  windowBack:.3,windowWidth:Math.min(2.36,depth-.6),windowHeight:Math.min(2,height-.55),doorHeight:Math.min(2.18,height-.1)})
 record(d.room,at)
 validate(d)
 for(const box of objects.slice(0,32)){
  const p=candidate(box)
  if(!fits(d,p))continue
  record(p,at)
  try{validate({...d,parts:[...d.parts,p]});d.parts.push(p)}catch{/* outside the editable range */}
 }
 const hints=s.room.review?.flatMap(w=>w.hints)??[]
 return {room:d.room,parts:d.parts,skipped:objects.length-d.parts.length,...(hints.length?{hints}:{})}
}
