import {compareFans} from './fan-curves'
import {dutyDefaults,exhaustFlow} from './quick-air'
import {airSpeed} from '../../sdk/airflow'
import type {Changes} from '../../sdk/studio'
import {displayFlow,legacy,straight,suggestDiameter} from './run-base'
import {added,crossSection} from './section'
import {canopy,hoodDefaults} from './hood'
import {priceRun,jobDefaults} from './job'
import {tools} from './quick-inputs'
import type {V} from './model'
import {blank,duct,hood} from './quick-metal'
import {curves,extraction,sizing} from './quick-air-drawing'
import {illustration,ink,label,path,teal} from './quick-drawing'

const rupees=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
const money=(paise:number)=>rupees.format(paise/100)
const area=(n:number)=>n.toFixed(3)+' m²'
export function initialValues(key:string):Changes{
 return {...dutyDefaults,...legacy,...added,...hoodDefaults,...jobDefaults,airUnit:'m³/h',...tools.get(key)!.values}
}
// scripts/build-calculators.mjs specialises this branch per page. In dev and tests use the page key.
declare const __DUCT_GUIDE__:string
export const builtGuide=typeof __DUCT_GUIDE__==='undefined'?undefined:__DUCT_GUIDE__
export function preview(key:string,values:Changes){
 const guide=builtGuide??key
 const v=values as V
 if(guide==='exhaust'){
  const q=exhaustFlow(values)
  return {...extraction(v.hoodLength,Number(values.exhaustRate),q),summary:['Exhaust airflow',+q.toFixed(3)+' m³/h',
   displayFlow(q,'CFM').toFixed(1)+' CFM · '+(q/3.6).toFixed(1)+' L/s']}
 }
 if(guide==='blower')return blowerResult(values)
 if(guide==='sizing'){
  const speed=airSpeed(v.flow/3600,crossSection(v).areaM2)
  const size=suggestDiameter(v.flow,v.target)
  const note=size?'Suggested Ø'+size+' mm':'No stocked size meets the target up to Ø800 mm'
  return {...sizing(v.diameter,size,speed,v.flow,v.target),summary:['Air speed',speed.toFixed(2)+' m/s',note+' · '+(+v.flow.toFixed(3))+' m³/h in Planner']}
 }
 if(guide==='hood'){
  const r=canopy(v)
  return {...hood(r,v.hoodStyle),summary:['Sheet cost',money(r.total),area(r.bill)+' billable · '+area(r.net)+' net with automatic outlet']}
 }
 if(guide==='estimate')return costs(v)
 const r=straight(v)
 if(guide==='sheet-cost')return {...blank(r),summary:['Sheet cost',money(r.cost.total!),
  area(r.cost.rows[0].bill!)+' to buy · '+r.massKg.toFixed(2)+' kg before extra stock']}
 return {...duct(r),summary:['Sheet area',area(r.sheetM2),r.profile.blankMm.toFixed(1)+' mm blank · '+r.massKg.toFixed(2)+' kg steel']}
}
export function reading(key:string,values:Changes){return preview(key,values).summary}

function costs(v:V){
 // The mixed-run calculator has no canopy or reducer controls.
 const r=priceRun(v,[])
 const rows=[...r.rows,{sku:'Labour',cost:r.charges.labor},{sku:'Delivery',cost:r.charges.delivery}]
 const high=Math.max(1,...rows.map(row=>row.cost??0))
 const bars=rows.map(({sku,cost},i)=>{
  const y=28+i*51
  return label(16,y,sku,'start')+label(464,y,cost===null?'Missing':money(cost),'end')+
   path('16 '+(y+15)+'h448','none','#c5dbd3',8)+
   (cost?path('16 '+(y+15)+'h'+448*cost/high,'none',i<3?teal:ink,8):'')
 }).join('')
 return {...illustration('Cost breakdown',bars,+r.length.toFixed(6)+' m total · '+v.ductWidth+' mm square duct'),
  summary:['Mixed run total',r.total===null?'Incomplete':money(r.total),
   r.missing.length?'Missing price for '+r.missing.join(', '):area(r.area)+' square duct sheet · '+v.pipeMetres+' m pipe · 1 adapter']}
}

function blowerResult(v:Changes){
 const pa=Number(v.staticPa),unit=String(v.airUnit),flow=Number(v.flow)
 const result=compareFans(flow,pa,Number(v.rho))
 const {suggested:fan,rows}=result
 const chart=curves(result,flow,pa,unit)
 const format=(n:number)=>displayFlow(n,unit).toFixed(1)+' '+unit
 if(!fan){
  const reason=rows.every(r=>r.status==='outside')?'Outside published curves':
   'Insufficient flow or motor capacity'
  return {...chart,summary:['Three S&P curves','No match',reason+'. Review a wider supplier range.']}
 }
 const point=fan.operating!
 return {...chart,summary:['Closest S&P match',fan.name,
  format(fan.available!)+' at '+pa+' Pa · Operating point '+format(point.flow)+' at '+point.pa.toFixed(1)+' Pa']}
}
