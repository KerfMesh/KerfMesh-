import {product} from './stock'
import {quote,takeoff,fields,change,type Design,type Item} from './design'
import {members} from './groups'
import {precision} from './format'
export {money,precision,download} from './format'
export function csv(d:Design){
 const q=quote(d)
 const rupees=(n:number)=>Math.round(n*100)/100
 const data=[['KerfMesh Interior',d.pricing.source,d.date,'INR'],['Supplier',d.pricing.supplier,d.pricing.adjusted?'Locally edited':'As supplied'],
  ...(d.pricing.quote?[['Quotation',d.pricing.quote.number,'Revision',d.pricing.quote.revision,'Valid through',d.pricing.quote.until]]:[]),['SKU','Unit','Net','Billable','Rate INR','Amount INR'],
  ...q.rows.map(r=>[r.sku,r.unit,precision(r.net),r.bill,r.price===null?'Missing':r.price/100,r.cost===null?'Missing':r.cost/100]),
  ['Materials',q.subtotal/100],['Labor',rupees(d.labor)],['Delivery',rupees(d.delivery)],['Installation',rupees(d.installation)],['Gross',q.gross/100],
  ['Discount %',d.discount],['Discount',q.reduction/100],['Contingency %',d.contingency],['Contingency',q.reserve/100],
  ['Before tax',q.base/100],['Tax %',d.tax],['Tax',q.tax/100],['Total',q.total===null?'Incomplete':q.total/100],
  ['Target',rupees(d.budget)],['Budget remaining',q.variance===null?'Incomplete':q.variance/100],['Panel grade','Unspecified'],['Panel thickness mm',18],['Panel waste %',d.waste],['Procurement',d.sheet?'Whole sheets':'By area'],
  ...(d.parts.some(p=>!p.existing&&product(p.kind))?[['Furniture allowances','Excludes appliances, plumbing, mirrors and accessories']]:[]),
  ['Component','Allocated materials INR'],...[...q.allocation].map(([id,v])=>[id,v/100]),
  ['Component','SKU','Net','Unit'],...takeoff(d).map(u=>[u.part,u.sku,precision(u.quantity),u.unit])]
 return '\uFEFF'+data.map(row=>row.map(cell=>typeof cell==='string'&&cell.includes(',')?'"'+cell+'"':cell).join(',')).join('\r\n')
}
export function inventory(d:Design){
 const {allocation}=quote(d)
 const rows=[
  ['Object','Status','Finish','Width m','Depth m','Height m','From left m','From back m','Rotation deg','Source','Uncertainty mm','Allocated materials INR','Approximate dimensions','Linked set','Preset ID','Pinned version'],
  ...d.parts.map((p,i)=>[p.kind+' '+(i+1),p.existing?'Existing':'Proposed',p.finish,p.width,p.depth,p.height,p.x,p.z,p.rotation,p.source,p.uncertainty,(allocation.get(p.id)??0)/100,Object.entries(p.observations??{}).map(([k,o])=>k+' '+o.source+' (uncertainty unknown)').join(' / '),p.link?'Set '+(d.parts.findIndex(i=>i.link===p.link)+1):'',p.definition?'Preset '+p.definition.id:'',p.definition?.version??''])
 ]
 return '\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')
}

export function finishOptions(d:Design,p:Item){
 const id=p.id+'.finish'
 const choices=fields(d).find(f=>f.id===id)?.choices??[]
 const affected=members(d,p)
 const proposed=affected.filter(i=>!i.existing)
 const base=quote(d)
 const options=choices.map(finish=>{
  const copy=structuredClone(d)
  change(copy,{[id]:finish})
  const total=quote(copy).total
  return {finish,total,delta:total===null||base.total===null?null:total-base.total}
 }).sort((a,b)=>(a.total??Infinity)-(b.total??Infinity))
 return {options,count:affected.length,billable:proposed.length,
  materials:base.missing.length?null:proposed.reduce((sum,i)=>sum+(base.allocation.get(i.id)??0),0)}
}
