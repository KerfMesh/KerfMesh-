import {quote,takeoff,type Design} from './design'
import {precision} from './format'
export {money,precision,download} from './format'
export function csv(d:Design){
 const q=quote(d)
 const rupees=(n:number)=>Math.round(n*100)/100
 const data=[['KerfMesh Interior',d.pricing.source,d.date,'INR'],['Supplier',d.pricing.supplier,d.pricing.adjusted?'Locally edited':'As supplied'],['SKU','Unit','Net','Billable','Rate INR','Amount INR'],
  ...q.rows.map(r=>[r.sku,r.unit,precision(r.net),r.bill,r.price===null?'Missing':r.price/100,r.cost===null?'Missing':r.cost/100]),
  ['Materials',q.subtotal/100],['Labor',rupees(d.labor)],['Delivery',rupees(d.delivery)],['Installation',rupees(d.installation)],['Gross',q.gross/100],
  ['Discount %',d.discount],['Discount',q.reduction/100],['Contingency %',d.contingency],['Contingency',q.reserve/100],
  ['Before tax',q.base/100],['Tax %',d.tax],['Tax',q.tax/100],['Total',q.total===null?'Incomplete':q.total/100],
  ['Target',rupees(d.budget)],['Panel waste %',d.waste],['Procurement',d.sheet?'Whole sheets':'By area'],
  ['Component','Allocated materials INR'],...[...q.allocation].map(([id,v])=>[id,v/100]),
  ['Component','SKU','Net','Unit'],...takeoff(d).map(u=>[u.part,u.sku,precision(u.quantity),u.unit])]
 return '\uFEFF'+data.map(row=>row.map(cell=>typeof cell==='string'&&cell.includes(',')?'"'+cell+'"':cell).join(',')).join('\r\n')
}
export function inventory(d:Design){
 const {allocation}=quote(d)
 const rows=[
  ['Object','Status','Finish','Width m','Depth m','Height m','From left m','From back m','Rotation deg','Source','Uncertainty mm','Allocated materials INR','Approximate dimensions'],
  ...d.parts.map((p,i)=>[p.kind+' '+(i+1),p.existing?'Existing':'Proposed',p.finish,p.width,p.depth,p.height,p.x,p.z,p.rotation,p.source,p.uncertainty,(allocation.get(p.id)??0)/100,Object.entries(p.observations??{}).map(([k,o])=>k+' '+o.source+' (uncertainty unknown)').join(' / ')])
 ]
 return '\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')
}
