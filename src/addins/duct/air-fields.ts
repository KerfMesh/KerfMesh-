import {section} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'
import {branchSlots} from './network'
import {limit} from './site-fields'

// Store demand in m³/h. Changing the display unit never converts saved inputs.
const metricPerCfm=60*.3048**3
export function toMetric(n:number,unit:string){return unit==='CFM'?n*metricPerCfm:n}
export function displayFlow(n:number,unit:string){return unit==='CFM'?n/metricPerCfm:n}

export function resetOutlet(i:number):Changes{
 return {['hoodOn'+i]:'Off',['hoodLen'+i]:0,['hoodDep'+i]:0,['hoodRim'+i]:0,['air'+i]:0,['lockB'+i]:'Off'}
}
export function totalDemand(values:Changes){
 let sum=Number(values.flow)
 for(const i of branchSlots){
  if(!values['parent'+i])continue
  const q=Number(values['air'+i])
  if(!q)return
  sum+=q
 }
 return sum
}
const defaults:Changes={}
const hoods=section('Outlet hoods'),locks=section('Size locks')
const demand=section('Outlet flows',['airUnit','Display flow',['m³/h','CFM']])
const losses=section('Fitting losses',['teeK','T branch K','',-1,100],['wyeK','Y branch K','',-1,100],
 ['throughK','Straight through K','',-1,100],['transitionK','Transition K','',-1,100])
for(let i=1;i<=limit;i++){
 defaults['lockS'+i]='Off'
 locks.fields.push(...section(locks.name,['lockS'+i,'Keep S'+i+' size',['Off','On']]).fields)
}
for(const i of branchSlots){
 Object.assign(defaults,resetOutlet(i))
 const prefix='B'+i+' '
 hoods.fields.push(...section(hoods.name,['hoodOn'+i,prefix+'hood',['Off','On']],
  ['hoodLen'+i,prefix+'length (0 inherits)','mm',0,12000],['hoodDep'+i,prefix+'depth (0 inherits)','mm',0,5000],
  ['hoodRim'+i,prefix+'rim level (0 inherits)','m',0,9]).fields)
 demand.fields.push(...section(demand.name,['air'+i,prefix+'flow (0 unset)','m³/h',0,20000]).fields)
 locks.fields.push(...section(locks.name,['lockB'+i,'Keep B'+i+' size',['Off','On']]).fields)
}
export const airDefaults={...defaults,airUnit:'m³/h',teeK:-1,wyeK:-1,throughK:-1,transitionK:-1}
export const airSections=[demand,hoods,locks,losses]
const shared=new Set(['flow','target','rho','darcy','elbow','terminal','additionalPa'])
export function airVisible(id:string,v:Changes){
 if(v.task==='Site drawing'&&shared.has(id))return true
 if(!Object.hasOwn(airDefaults,id))return
 if(v.task!=='Site drawing'||!v.legCount)return false
 const i=Number(id.replace(/\D/g,''))
 if(!i)return true
 if(id.startsWith('lockS'))return i<=Number(v.legCount)
 if(!v['parent'+i])return false
 return !/^hood(Len|Dep|Rim)/.test(id)||v['hoodOn'+i]==='On'
}
export function checkCoefficients(v:Changes){
 for(const f of losses.fields){
  const k=Number(v[f.id])
  if(k<0&&k!==-1)throw Error(f.label+' must be non-negative or -1 for unknown.')
 }
}
