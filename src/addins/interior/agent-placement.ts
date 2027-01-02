import type {Changes,Field} from '../../sdk/studio'
import {change,make,items,fits,type Design,type Kind} from './design'

const ids=Array.from({length:4},(_,i)=>'@place'+(i+1))
const choices=items.map(i=>i.id)
export const insertions:Field[]=ids.map((id,i)=>({id,target:'room',label:'Add item '+(i+1),type:'choice',
 path:['Interior','Room','Furniture placement'],unit:'',choices:['None',...choices],trackable:false}))
// Use the same collision and room checks as manual placements. Bound the search
// even on a full plan. Apply only inside the journal's draft or preview copy.
function place(d:Design,kind:Kind){
 const p=make(kind,0,0),w=d.room.width-p.width,z=d.room.depth-p.depth
 for(const row of [4,2,6,1,7,0,8,3,5])for(const col of [4,2,6,1,7,0,8,3,5]){
  p.x=p.width/2+w*col/8
  p.z=p.depth/2+z*row/8
  if(fits(d,p)){d.parts.push(p);return}
 }
 throw Error('No clear position for '+kind+'. Try manual placement.')
}
export function withPlacement(d:Design,values:Changes,observation?:Parameters<typeof change>[2]){
 const edits={...values}
 for(const id of ids)delete edits[id]
 change(d,edits,observation)
 for(const id of ids){
  const kind=values[id]
  if(kind===undefined||kind==='None')continue
  if(typeof kind!=='string'||!choices.includes(kind))throw Error('Choose furniture from the starter library.')
  place(d,kind as Kind)
 }
}
