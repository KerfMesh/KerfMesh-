import type {Design,Item} from './design'
import {turnScan} from './scan-file'
import type {DraftRoom} from './reconstruct'

type Pair={from:Item;to:Item}
function similar(a:Item,b:Item){
 return a.kind===b.kind&&Math.abs(a.height-b.height)<=.08&&
  Math.abs(a.width-b.width)<=.08&&Math.abs(a.depth-b.depth)<=.08
}
function controls(doc:Design,draft:DraftRoom){
 const current=doc.parts.filter(p=>p.existing&&!p.link)
 const pairs:Pair[]=[]
 for(const p of draft.parts){
  if(!p.existing||p.kind==='Object')continue
  const choices=current.filter(q=>similar(p,q))
  if(choices.length!==1)continue
  const to=choices[0]
  if(draft.parts.filter(q=>similar(q,to)).length!==1)continue
  pairs.push({from:p,to})
 }
 return pairs
}
function spread(pairs:Pair[]){
 return pairs.some(({from:a})=>pairs.some(({from:b})=>Math.hypot(a.x-b.x,a.z-b.z)>=.75))
}
function offset(pairs:Pair[],axis:'x'|'z'){
 return pairs.reduce((sum,p)=>sum+p.to[axis]-p.from[axis],0)/pairs.length
}
function subset(room:Design['room'],part:Design['room'],x:number,z:number){
 if(part.width>room.width-.12&&part.depth>room.depth-.12)return false
 return x>=-.06&&z>=-.06&&x+part.width<=room.width+.06&&z+part.depth<=room.depth+.06
}
const mm=(n:number)=>Math.round(n*1000)
function fit(doc:Design,draft:DraftRoom,degrees:number){
 const pairs=controls(doc,draft)
 if(!spread(pairs))return
 const dx=offset(pairs,'x'),dz=offset(pairs,'z')
 if(!subset(doc.room,draft.room,dx,dz))return
 const max=Math.max(...pairs.map(({from:a,to:b})=>Math.hypot(a.x+dx-b.x,a.z+dz-b.z)))
 if(max>.060001)return
 const parts=draft.parts.map(p=>({...p,x:mm(p.x+dx)/1000,z:mm(p.z+dz)/1000}))
 return {degrees,xMm:mm(dx),zMm:mm(dz),residualMm:mm(max),count:pairs.length,
  layout:{room:doc.room,parts,skipped:draft.skipped}}
}
// A partial scan can only propose furniture changes. Preserve the authoritative
// room, openings and prices and pass every candidate through mergeScan.
export function partialAlignment(doc:Design,draft:DraftRoom){
 if(!draft.room.observations?.width||!draft.room.observations.depth||!draft.room.observations.height)return
 if(doc.room.shape!=='Rectangle'||Math.abs(doc.room.height-draft.room.height)>.12)return
 const options=[]
 for(let turn=0;turn<360;turn+=90){
  const match=fit(doc,draft,turn)
  if(match)options.push(match)
  draft=turnScan(draft)
 }
 if(options.length===1)return options[0]
}
