import {emptyRoom,validate,fits,make,type Design,type Item} from './design'
import type {DraftRoom} from './reconstruct'

const dimensions=['width','depth','height'] as const
function clean(doc:Design,draft:DraftRoom){
 const copy=structuredClone(doc)
 emptyRoom(copy)
 const {room,parts}=draft
 function records(p:Item|Design['room']){
  const obs=p.observations
  const observations:NonNullable<Item['observations']>={}
  for(const key of dimensions){
   const record=obs?.[key]
   if(!record||!['Depth scan','Tracked AR'].includes(record.source))throw Error('Missing scan measurements.')
   observations[key]=record
  }
  return {width:p.width,depth:p.depth,height:p.height,observations}
 }
 Object.assign(copy.room,records(room),{openings:false,windowBack:.3,
  windowWidth:Math.min(2.36,room.depth-.6),windowHeight:Math.min(2,room.height-.55),doorHeight:Math.min(2.18,room.height-.1)})
 copy.parts=parts.map(p=>({...make(p.kind,p.x,p.z),...records(p),rotation:p.rotation,existing:true}))
 validate(copy)
 return {room:copy.room,parts:copy.parts,skipped:0}
}
export function encodeScan(d:Design,draft:DraftRoom){
 const {room,parts}=clean(d,draft)
 const dims=({width,depth,height,observations}:Design['room']|Item)=>({width,depth,height,observations})
 return JSON.stringify({format:'KerfMesh scan',version:1,unit:'m',room:dims(room),
  parts:parts.map(p=>({...dims(p),kind:p.kind,x:p.x,z:p.z,rotation:p.rotation}))})
}
export function readScan(d:Design,text:string):DraftRoom{
 if(text.length>60000)throw Error('Scan exceeds 60 KB.')
 const data=JSON.parse(text)
 if(data?.format!=='KerfMesh scan'||data.version!==1||data.unit!=='m'||!data.room||
  !Array.isArray(data.parts)||data.parts.length>32)throw Error('Expected a KerfMesh metric scan.')
 return clean(d,data)
}
export function turnScan(layout:DraftRoom):DraftRoom{
 const r=layout.room
 return {...layout,room:{...r,width:r.depth,depth:r.width,
  observations:{...r.observations,width:r.observations!.depth,depth:r.observations!.width}},
  parts:layout.parts.map(p=>({...p,x:+(r.depth-p.z).toFixed(4),z:p.x,rotation:(p.rotation+90)%360}))}
}
export function mergeScan(doc:Design,layout:DraftRoom){
 const d=structuredClone(doc)
 for(const k of dimensions)if(Math.abs(d.room[k]-layout.room[k])>.120001)
   throw Error('Room dimensions differ by over 12 cm. Rotate or rescan before merging.')
 let skipped=layout.skipped
 const added:Item[]=[]
 for(const p of layout.parts){
  if(d.parts.length>=32||!fits(d,p)||d.parts.some(other=>other.id===p.id||Math.hypot(p.x-other.x,p.z-other.z)<.18)){skipped++;continue}
  d.parts.push(p);added.push(p)
 }
 validate(d)
 return {room:d.room,parts:d.parts,skipped,added}
}
