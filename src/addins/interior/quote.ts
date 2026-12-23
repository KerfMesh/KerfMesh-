import {quote,type Design} from './design'
import {precision} from './format'
export {money,precision,download} from './format'
export function csv(d:Design){
 const q=quote(d)
 const data=[['KerfMesh Interior','Local illustrative rates',d.date,'INR'],['SKU','Unit','Net','Billable','Rate INR','Amount INR'],
  ...q.rows.map(r=>[r.sku,r.unit,precision(r.net),r.bill,r.price===null?'Missing':r.price/100,r.cost===null?'Missing':r.cost/100]),
  ['Materials',q.subtotal/100],['Labor',d.labor],['Delivery',d.delivery],['Tax %',d.tax],['Tax',q.tax/100],['Total',q.total===null?'Incomplete':q.total/100],
  ['Target',d.budget],['Panel waste %',d.waste],['Procurement',d.sheet?'Whole sheets':'By area'],
  ['Component','Allocated materials INR'],...[...q.allocation].map(([id,v])=>[id,v/100])]
 return '\uFEFF'+data.map(row=>row.join(',')).join('\r\n')
}
export function inventory(d:Design){
 const {allocation}=quote(d)
 const rows=[
  ['Object','Status','Finish','Width m','Depth m','Height m','From left m','From back m','Rotation deg','Source','Uncertainty mm','Allocated materials INR','Approximate dimensions'],
  ...d.parts.map((p,i)=>[p.kind+' '+(i+1),p.existing?'Existing':'Proposed',p.finish,p.width,p.depth,p.height,p.x,p.z,p.rotation,p.source,p.uncertainty,(allocation.get(p.id)??0)/100,Object.entries(p.observations??{}).map(([k,o])=>k+' '+o.source+' (uncertainty unknown)').join(' / ')])
 ]
 return '\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')
}
