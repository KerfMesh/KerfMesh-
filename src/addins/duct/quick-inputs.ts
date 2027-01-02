import {dutyInputs,flowProblem} from './quick-air'
// Each calculator exposes a subset of one existing Duct Planner study.
// Keep hidden dimensions, document metadata and arbitrary URL keys out of the handoff.
import {checkStudyField,registry,section,type Edit} from '../../sdk/studies'
import type {Changes,Field} from '../../sdk/studio'
import {airFields,lengthFields,unitField} from './run-base'
import {profileFields,priceFields,visible} from './section'
import {hoodSections} from './hood'
import {example,jobSections} from './job'
import manifest from './manifest'

const rectangular={task:'By length',profile:'Rectangular sheet',straightLength:5,
 ductWidth:400,ductHeight:250,rateBasis:'Per m²',areaRate:800,seam:0}
const sheet=['profile','straightLength','ductWidth','ductHeight','diameter','seam','gauge']
type Tool={section:string;values:Changes;ids:string[]}
export const tools=new Map<string,Tool>([
 ['area',{section:'Section',values:rectangular,ids:sheet}],
 ['sheet-cost',{section:'Rates',values:{...rectangular,waste:10},
  ids:[...sheet,'waste','rateBasis','areaRate','metal','density']}],
 ['sizing',{section:'Air',values:{task:'Duct run',profile:'Round sheet',beam:'Off',diameter:200,flow:750,target:5},
  ids:['flow','airUnit','diameter','target']}],
 ['exhaust',{section:'Air',values:{task:'Duct run',profile:'Round sheet',beam:'Off',diameter:355,hoodLength:2000},
  ids:['hoodLength','exhaustRate']}],
 ['blower',{section:'Air',values:{task:'Duct run',profile:'Round sheet',beam:'Off',diameter:355,flow:1800},
  ids:['flow','airUnit','staticPa','rho']}],
 ['hood',{section:'Hood',values:{task:'Hood sheets'},
  ids:['hoodStyle','hoodRise','hoodLength','hoodDepth','hoodRate','hoodWaste']}],
 ['estimate',{section:'Scope',values:{...example,task:'Estimate'},
  ids:['pipeMetres','pipeRate','sheetMetres','areaRate','ductWidth','adapterPrice','fabrication','freight']}]
])

export function quickFields(key:string){
 const sections=[dutyInputs,lengthFields,profileFields,priceFields,airFields,section('Air',unitField),...hoodSections,...jobSections]
 const fields=registry({manifest,sections},'duct-quick-'+key)
 return tools.get(key)!.ids.map(id=>{
  const f=fields.find(f=>f.id===id)!
  if(id==='profile')return {...f,choices:f.choices!.filter(c=>c!=='Round pipe')}
  return f
 })
}
export function activeField(key:string,id:string,values:Changes){
 return key==='area'||key==='sheet-cost'?visible(id,values):true
}

// Both directions require one complete, typed set of visible fields, in canonical units.
export function quickEdit(key:string,fields:Field[],changes:Changes):Extract<Edit,{changes:Changes}>{
 const active=fields.filter(f=>activeField(key,f.id,changes))
 for(const f of active)checkStudyField(f,changes[f.id])
 const issue=flowProblem(key,changes)
 if(issue)throw Error(issue)
 if(active.length!==Object.keys(changes).length)throw Error('Unexpected calculator input.')
 return {changes}
}

export function quickHash(key:string,edit:{changes:Changes}){
 const params=new URLSearchParams({calc:key})
 for(const [id,value] of Object.entries(edit.changes))params.set(id,String(value))
 return '#'+params
}

export function readQuickEdit(key:string,hash:string){
 if(!hash.startsWith('#calc=')||hash.length>1024||!tools.has(key))return
 const params=new URLSearchParams(hash.slice(1))
 if(params.get('calc')!==key)return
 const fields=quickFields(key)
 const changes=decode(fields,params)
 if(!changes)return
 try{return quickEdit(key,fields,changes)}catch{return}
}
function decode(fields:Field[],params:URLSearchParams){
 const changes:Changes={}
 for(const f of fields){
  const value=params.get(f.id)
  if(value===null)continue
  changes[f.id]=f.type==='number'?Number(value):value
  if(!value.trim()||String(changes[f.id])!==value)return
 }
 if(params.size===Object.keys(changes).length+1)return changes
}
