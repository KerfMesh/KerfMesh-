import type {V} from './model'
import type {Site} from './site-plan'
import {crossSection,pricing} from './section'

type Item={name:string;quantity:number;unit:string;cost:number}
export type CustomerQuote={
 business:string;scope:string;items:{name:string;quantity:string}[]
 beforeTax:number;taxPct:number;tax:number;total:number;notes:string[]
}
export const money=(paise:number)=>'₹'+(paise/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
const amount=(value:number)=>Math.round(value*100)
function percent(n:number,max:number){
 const bp=Math.round(n*100)
 if(!Number.isFinite(n)||n<0||n>max||Math.abs(n*100-bp)>1e-7)throw Error('Check percentages. Use up to two decimal places.')
 return BigInt(bp)
}
// All financial values are paise. Apply margin to the private cost, then tax to the sale.
export function sale(cost:number,margin:number,taxPct:number){
 if(!Number.isSafeInteger(cost)||cost<0)throw Error('Check quote costs.')
 const divisor=10000n-percent(margin,95)
 const beforeTax=(BigInt(cost)*10000n+divisor/2n)/divisor
 const tax=(beforeTax*percent(taxPct,100)+5000n)/10000n
 const total=Number(beforeTax+tax)
 if(!Number.isSafeInteger(total))throw Error('Quote exceeds the supported amount.')
 return {beforeTax:Number(beforeTax),taxPct,tax:Number(tax),total}
}
export const quantity=(n:number)=>String(+n.toFixed(6))

type Add=(name:string,quantity:number,unit:string,cost:number)=>void
function addEquipment(site:Site|undefined,add:Add,notes:string[]){
 if(!site)return
 const {equipment,order,panels}=site
 if(panels)add(panels.count===1?'Hood panels':panels.count+' hoods · panels',panels.gross,'m²',panels.total)
 if(equipment?.bench)notes.push('Grill and table excluded.')
 if(order){
  for(const i of order.items)add(i.name,i.count,'each',amount(i.amount??0))
  notes.push('Connector and discharge excluded. Confirm fan duty and opening.')
  if(order.price&&!order.meets)notes.push(order.check+' — supplier review required.')
 }
}
function addWork(v:V,add:Add,notes:string[]){
 if(v.fabrication)add('Labour',1,'job',amount(v.fabrication))
 if(v.freight)add('Delivery',1,'job',amount(v.freight))
 if(!v.installRate&&!v.fabrication)notes.push('Installation excluded.')
}
function sizeLabel(site:Site){
 const sizes=new Set([site.p.label])
 for(const l of site.parts)sizes.add(l.p.label)
 for(const l of site.branches)sizes.add(l.p.label)
 return sizes.size===1?site.p.label:'Mixed sizes ('+sizes.size+')'
}
function source(v:V,site?:Site){
 if(site ? site.v!==v||v.task!=='Site drawing' : v.task!=='By length')throw Error('Reopen the current drawing to quote it.')
 const p=site?.p??crossSection(v),length=site?.length??v.straightLength
 const size=site?.network?sizeLabel(site):p.label
 const scope=(site?'Site drawing':'Straight run')+' · '+v.profile+' · '+size+' · '+quantity(length)+' m'
 return {p,length,scope}
}
// The site argument is the committed drawing, never the dotted preview.
export function quote(v:V,site?:Site){
 const {p,length,scope}=source(v,site)
 const items:Item[]=[],missing=[...(site?.issues??[])]
 const notes=[site?'Centreline lengths. Verify bend deductions and supports on site.':'Straight duct only. Fittings and supports excluded.']
 const add=(name:string,quantity:number,unit:string,cost:number)=>{
  if(!quantity)return
  if(!Number.isSafeInteger(cost)||cost<=0)missing.push('Price required · '+name)
  items.push({name,quantity,unit,cost})
 }
 if(!length)missing.push('Draw at least one section.')
 else if(site?.network){
  items.push(...site.network.items)
  missing.push(...site.network.missing)
  notes.push('Check sizes and junctions against the drawing before fabrication.')
 }else {
  const {rows}=pricing(v,p,length,site?.bends??0,site?.supports.length??0)
  for(const r of rows)add(r.sku,r.net,r.unit,r.cost!)
 }
 addEquipment(site,add,notes)
 addWork(v,add,notes)
 const cost=items.reduce((sum,i)=>sum+i.cost,0)
 let customer:CustomerQuote|undefined
 try{
  if(!missing.length)customer={
   business:v.quoteBusiness.trim(),scope,notes,...sale(cost,v.marginPct,v.taxPct),
   items:items.map(i=>({name:i.name,quantity:quantity(i.quantity)+' '+i.unit}))
  }
 }catch(error){missing.push((error as Error).message)}
 return {items,cost,missing,customer}
}
