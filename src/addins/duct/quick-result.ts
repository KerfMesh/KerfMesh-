import {airSpeed} from '../../sdk/airflow'
import type {Changes} from '../../sdk/studio'
import {legacy,straight,suggestDiameter} from './run-base'
import {added,crossSection} from './section'
import {canopy,hoodDefaults} from './hood'
import {job,jobDefaults} from './job'
import {tools} from './quick-inputs'
import type {V} from './model'

const rupees=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
const money=(paise:number)=>rupees.format(paise/100)
const area=(n:number)=>n.toFixed(3)+' m²'
export function initialValues(key:string):Changes{
 return {...legacy,...added,...hoodDefaults,...jobDefaults,airUnit:'m³/h',...tools.get(key)!.values}
}
export function reading(key:string,values:Changes){
 const v=values as V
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
