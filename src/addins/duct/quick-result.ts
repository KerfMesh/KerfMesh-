import {compareFans} from './fan-curves'
import {dutyDefaults,exhaustFlow} from './quick-air'
import {airSpeed} from '../../sdk/airflow'
import type {Changes} from '../../sdk/studio'
import {displayFlow,legacy,straight,suggestDiameter} from './run-base'
import {added,crossSection} from './section'
import {canopy,hoodDefaults} from './hood'
import {job,jobDefaults} from './job'
import {tools} from './quick-inputs'
import type {V} from './model'

const rupees=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
const money=(paise:number)=>rupees.format(paise/100)
const area=(n:number)=>n.toFixed(3)+' m²'
export function initialValues(key:string):Changes{
 return {...dutyDefaults,...legacy,...added,...hoodDefaults,...jobDefaults,airUnit:'m³/h',...tools.get(key)!.values}
}
export function reading(key:string,values:Changes){
 const v=values as V
 if(key==='exhaust'){
  const q=exhaustFlow(values)
  return ['Exhaust airflow',+q.toFixed(3)+' m³/h',displayFlow(q,'CFM').toFixed(1)+' CFM · '+(q/3.6).toFixed(1)+' L/s']
 }
 if(key==='blower')return blowerResult(values)
 if(key==='sizing'){
  const speed=airSpeed(v.flow/3600,crossSection(v).areaM2)
  const size=suggestDiameter(v.flow,v.target)
  const note=size?'Suggested Ø'+size+' mm':'No stocked size meets the target up to Ø800 mm'
  return ['Air speed',speed.toFixed(2)+' m/s',note+' · '+(+v.flow.toFixed(3))+' m³/h in Planner']
 }
 if(key==='hood'){
  const r=canopy(v)
  return ['Sheet cost',money(r.total),area(r.bill)+' billable · '+area(r.net)+' net with automatic outlet']
 }
 if(key==='estimate'){
  const r=job(v)
  return ['Mixed run total',r.total===null?'Incomplete':money(r.total),
   r.missing.length?'Missing price for '+r.missing.join(', '):area(r.area)+' square duct sheet · '+v.pipeMetres+' m pipe · 1 adapter']
 }
 const r=straight(v)
 if(key==='sheet-cost')return ['Sheet cost',money(r.cost.total!),
  area(r.cost.rows[0].bill!)+' to buy · '+r.massKg.toFixed(2)+' kg before extra stock']
 return ['Sheet area',area(r.sheetM2),r.profile.blankMm.toFixed(1)+' mm blank · '+r.massKg.toFixed(2)+' kg steel']
}

function blowerResult(v:Changes){
 const pa=Number(v.staticPa),unit=String(v.airUnit)
 const {suggested:fan,rows}=compareFans(Number(v.flow),pa,Number(v.rho))
 const format=(n:number)=>displayFlow(n,unit).toFixed(1)+' '+unit
 if(!fan){
  const reason=rows.every(r=>r.status==='outside')?'Outside published curves':
   'Insufficient flow or motor capacity'
  return ['Three S&P curves','No match',reason+'. Review a wider supplier range.']
 }
 const point=fan.operating!
 return ['Closest S&P match',fan.name,
  format(fan.available!)+' at '+pa+' Pa · Operating point '+format(point.flow)+' at '+point.pa.toFixed(1)+' Pa']
}
