import type {AgentVocabulary,Changes,Value} from '../../sdk/studio'

import {networkKeys,networkStep,checkNetwork} from './agent-network'
import {expandRoute,prepareRoute,routeFields} from './agent-route'
const profiles:Record<string,Changes>={
 'wall riser':{blower:'Wall to roof'},'blower route wall roof':{blower:'Wall to roof'},
 'duct run':{task:'Duct run'},'site drawing':{task:'Site drawing'},'by length':{task:'By length'},
 'hood sheets':{task:'Hood sheets'},estimate:{task:'Estimate'},transition:{task:'Transition'},
 'round duct':{profile:'Round sheet'},'square duct':{profile:'Square sheet'},
 'rectangular duct':{profile:'Rectangular sheet'},'round pipe':{profile:'Round pipe'}
}
function roundProfile(value:unknown){return value==='Round pipe'?'Round pipe':'Round sheet'}
function mode(v:Changes,current:string){
 const keys=Object.keys(v)
 if(keys.some(id=>id.startsWith('hood')))return 'Hood sheets'
 if('straightLength' in v)return 'By length'
 if('flow' in v||'target' in v||'spacing' in v)return 'Duct run'
 if('profile' in v&&!['Duct run','By length','Site drawing'].includes(current))return 'By length'
 return current
}
function allowHood(v:Changes,target:string){return target==='Hood sheets'||(target==='Site drawing'&&v.station)}
function checkMode(v:Changes,target:string){
 const run=['Duct run','By length','Site drawing'].includes(target)
 const runOnly=target==='Site drawing'?['target','spacing']:['flow','target','spacing']
 for(const key of Object.keys(v)){
  if(key==='task')continue
  if(key.startsWith('hood')?!allowHood(v,target):!run)throw Error('Preview different design modes separately.')
  if(key==='straightLength'&&target!=='By length')throw Error('Use By length for a measured length.')
  if(runOnly.includes(key)&&target!=='Duct run')throw Error('Use Duct run for airflow and spacing.')
 }

}
function shape(v:Changes,current:unknown){
 if('diameter' in v){
  if('ductWidth' in v||'ductHeight' in v)throw Error('Choose a single duct shape.')
  v.profile??=roundProfile(current)
  if(!String(v.profile).startsWith('Round'))throw Error('Choose a single duct shape.')
 }else if('ductWidth' in v||'ductHeight' in v){
  if('profile' in v&&v.profile!=='Rectangular sheet')throw Error('Choose a single duct shape.')
  v.profile='Rectangular sheet'
 }
}
export default {
 dictation:true,expand:expandRoute,compile:networkStep,derivedFields:['legCount',...networkKeys],
 ideas:["4 m right; 2 m front; T branch S1 at 1 m right 1.5 m 160 mm; reduce S2 to 200 mm","Draw 3 m right then 2 m front","Design summary","What is the diameter?","Increase diameter by 25 mm","Length 8 m with diameter 315 mm"],
 examples:['Diameter 315 mm','Length 8 m and diameter 250 mm','Rectangular duct 400 × 250 mm','Hood 2700 × 1200 × 450 mm','Airflow 900 m³/h'],
 fields:{...routeFields,'tee rate':'teeRate','wye rate':'wyeRate','reducer rate':'reducerRate','installation rate':'installRate','support rate':'supportRate','elbow rate':'elbowRate',diameter:'diameter','duct diameter':'diameter',length:'straightLength','duct length':'straightLength',
  'duct width':'ductWidth','duct height':'ductHeight','hood length':'hoodLength','hood depth':'hoodDepth',
  'hood height':'hoodRise','hood thickness':'hoodGauge','hood waste':'hoodWaste',
  thickness:'gauge',gauge:'gauge',seam:'seam',waste:'waste',spacing:'spacing',
  airflow:'flow',flow:'flow','air flow':'flow','speed target':'target'},
 dimensions:{room:['width','depth','height'],hood:['hoodLength','hoodDepth','hoodRise'],'rectangular duct':['ductWidth','ductHeight']},
 modes:profiles,
 prepare(edits,read,text){
  const v={...edits}
  assemble(v,read,text)
  const current=String(read('task'))
  const next=current==='Site drawing'&&read('blower')!=='Off'&&'flow' in v?current:mode(v,current)
  const target=String(v.task??next)
  checkMode(v,target)
  if(current!==next)v.task??=next
  return v
 }
} satisfies AgentVocabulary

function assemble(v:Changes,read:(id:string)=>Value,text:string){
  const append=/^extend +/i.test(text.trim())
  prepareRoute(v,read,append)
  if(append&&!v.legCount)throw Error('Give the next section length and direction after extend.')
  shape(v,read('profile'))
  checkNetwork(v,read,expandRoute(text))
}
