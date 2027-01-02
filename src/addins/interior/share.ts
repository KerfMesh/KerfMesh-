import {sample,make,validate,quote,quantities,type Design,type Item,type Kind} from './design'
import {collection} from './stock'
import type {Snapshot,Quotation} from '../../sdk/design-link'

// Geometry only. No observations, room photos, private library or rate identifiers.
const roomKeys=['width','depth','height','shape','cutWidth','cutDepth','cutX','cutZ',
 'openings','openingType','hinge','doorWidth','doorHeight','doorRight','windowBack',
 'windowWidth','windowHeight','sill','decor','wallTone','floorTone','useColours'] as const
const itemKeys=['kind','width','height','depth','x','z','rotation','finish','existing'] as const
function roomQuote(d:Design):Quotation|undefined{
 const q=quote(d)
 if(q.total===null)return
 const items=q.rows.map(r=>({name:r.sku,quantity:+r.net.toFixed(4)+' '+r.unit}))
 for(const [name,value] of [['Labour',d.labor],['Delivery',d.delivery],['Installation',d.installation]]){
  if(value)items.push({name:String(name),quantity:'1 job'})
 }
 return {business:'Room estimate',scope:+quantities(d).floor.toFixed(3)+' m² · '+d.parts.filter(p=>!p.existing).length+' proposed pieces',
  items,notes:['Net quantities shown. The total includes selected purchase allowances, discounts and contingency.',
   'Existing furniture, staging decor, lights and curtains are excluded. Confirm finishes and fittings.'],
  beforeTax:q.base,tax:q.tax,taxPct:d.tax,total:q.total}
}
export function roomSnapshot(doc:Design):Snapshot{
 const room=roomKeys.map(k=>doc.room[k]),items=doc.parts.map(p=>itemKeys.map(k=>p[k]))
 return {app:'interior',geometry:[room,items],quote:roomQuote(doc)}
}
function restore(target:object,keys:readonly string[],data:unknown){
 if(!Array.isArray(data)||data.length!==keys.length)throw Error('Invalid dimensions')
 keys.forEach((key,i)=>{
  if(typeof data[i]!==typeof Reflect.get(target,key))throw Error('Invalid property')
  Reflect.set(target,key,data[i])
 })
}
function piece(row:unknown,i:number):Item{
 if(!Array.isArray(row)||typeof row[0]!=='string')throw Error('Invalid model')
 const p=make(row[0] as Kind,0,0,'part-'+i)
 restore(p,itemKeys,row)
 return p
}
export async function readRoom(geometry:unknown){
 if(!Array.isArray(geometry)||geometry.length!==2)throw Error('Invalid room')
 const [room,items]=geometry
 if(!Array.isArray(items)||items.length>32)throw Error('Invalid furniture')
 const d=sample()
 restore(d.room,roomKeys,room)
 await collection()
 d.parts=items.map(piece)
 validate(d)
 return d
}
