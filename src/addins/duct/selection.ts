import {airLoss,fanPoint} from '../../sdk/airflow'
import {section,type Report} from '../../sdk/studies'
import type {V} from './model'
import type {Blower} from './blower'
import type {crossSection} from './section'

// S&P USA STXD catalogue, performance tables 10 and 12. Flow (CFM) at
// 0, 0.125, ... in. w.g. Stop at the last documented point in each row.
export const catalogue='https://www.solerpalau-usa.com/documents/Catalog/cat-stxd-stxde.pdf'
export const ratings=[
 {name:'STXD 10 · 1000 rpm',cfm:[838,726,591,360],price:'fan10Low'},
 {name:'STXD 10 · 1600 rpm',cfm:[1340,1275,1202,1123,1045,955,856,731,507],price:'fan10High'},
 {name:'STXD 12 · 1500 rpm',cfm:[1672,1573,1481,1376,1273,1156,1028,863],price:'fan12'}
] as const
export const options=['Compare',...ratings.map(r=>r.name),'Supplier curve']
export const selectionDefaults={fanChoice:'Compare',fan10Low:0,fan10High:0,fan12:0,supplierPrice:0,
 outdoorRate:0,outdoorSpacing:1.8,standRate:0,additionalPa:0}
export const selectionFields=section('Blower & supports',
 ['fanChoice','Blower',options],['additionalPa','Other losses','Pa',0,10000],
 ['outdoorSpacing','Outdoor spacing','m',.2,10],['outdoorRate','Each outdoor support','₹',0,1000000],
 ['standRate','Blower stand','₹',0,1000000],
 ...ratings.map(r=>[r.price,r.name,'₹',0,10000000] as [string,string,string,number,number]),
 ['supplierPrice','Supplier blower','₹',0,10000000])

export function atPressure(cfm:readonly number[],pa:number){
 // Use the next higher tabulated pressure, never extrapolate.
 const i=Math.ceil(pa/(249.08891/8))
 return i<cfm.length?cfm[i]*1.69901079552:undefined
}
function duty(v:V,p:ReturnType<typeof crossSection>,lengthM:number,bends:number){
 const c={diameterM:p.hydraulicM,areaM2:p.areaM2,flowM3s:v.flow/3600,density:v.rho,
  darcy:v.darcy,elbowK:v.elbow, endK:v.terminal,lengthM,bends}
 const loss=airLoss(c)
 const pa=loss.totalPa+v.additionalPa
 const rows=ratings.map(r=>({...r,available:atPressure(r.cfm,pa)}))
 const suggested=rows.find(r=>r.available!==undefined&&r.available>=v.flow)
 const chosen=rows.find(r=>r.name===v.fanChoice)
 if(v.fanChoice==='Supplier curve'){
  const point=fanPoint({...c,endK:c.endK+v.additionalPa/loss.dynamicPa},v.fanPa,v.free/3600)
  return {pa,rows,suggested,price:'supplierPrice' as const,meets:point?.meetsDemand}
 }
 return {pa,rows,suggested,price:chosen?.price,meets:chosen?.available===undefined?undefined:chosen.available>=v.flow}
}
function item(name:string,count:number,rate:number){
 const paise=Math.round(rate*100)
 return {name,count,rate:paise/100,amount:paise?paise*count/100:undefined}
}
export function priceKey(name:string){
 return name==='Supplier curve'?'supplierPrice' as const:ratings.find(r=>r.name===name)?.price
}
// A single uniform run cannot stand in for the flows and losses of a network.
// Keep the chosen supplier's price but do not evaluate or recommend a model.
function priceOnly(name:string){
 return {pa:undefined,rows:[],suggested:undefined,price:priceKey(name),meets:undefined}
}
function dutyLabel(pa:number|undefined,meets:boolean|undefined){
 if(pa===undefined)return 'Network duty unverified'
 return meets===false?'Below required airflow':meets?'Meets estimated duty':'Duty unverified'
}
export function selection(v:V,p:ReturnType<typeof crossSection>,length:number,bends:number,fan:Blower,mixed=false){
 const sizing=mixed?priceOnly(v.fanChoice):duty(v,p,length,bends)
 const count=fan.spans.slice(1).reduce((n,l)=>n+Math.ceil(l.lengthM/v.outdoorSpacing-1e-9),0)
 const items=[item('Outdoor supports',count,v.outdoorRate),item('Blower stand',1,v.standRate),
  item(sizing.price?v.fanChoice:'Blower to select',1,sizing.price?v[sizing.price]:0)]
 const extra=Math.round(100*items.reduce((sum,i)=>sum+(i.amount??0),0))/100
 const missing=items.filter(i=>i.amount===undefined).map(i=>i.name)
 const check=dutyLabel(sizing.pa,sizing.meets)
 return {...sizing,extra,missing,count,items,check}
}
export type Selection=ReturnType<typeof selection>
export function equipmentReport(q:Selection,rows:Report['rows'],warnings:string[],flow:number|''){
 for(const item of q.items)rows.push([item.name,'','','','','','','','','',item.count,item.rate||'Unpriced',item.amount??'Unpriced'])
 rows.push(['Duty · '+q.check,'','','','','','','','','','','','',flow,q.pa===undefined?'':Math.ceil(q.pa)])
 warnings.push('Partial subtotal. Check connector and discharge costs.'+(q.missing.length?' Unpriced · '+q.missing.join(', ')+'.':''))
 if(q.pa===undefined||q.price&&!q.meets)warnings.push(q.check+'. Check supplier data.')
}
