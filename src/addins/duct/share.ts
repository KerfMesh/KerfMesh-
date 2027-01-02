import type {Snapshot,Quotation} from '../../sdk/design-link'
import type {StudyDoc} from '../../sdk/studies'
import {studyAdapter} from '../../sdk/studies'
import {readSpace} from '../../sdk/room-exchange'
import {quote,quantity,sale} from './quote'
import {spec,run,type V} from './model'
import {drawing} from './site-plan'
import {job} from './job'
import {canopy} from './hood'
import {transition} from './transition'

// Version 1 uses only fields that describe visible geometry. A task switch,
// deleted span or pending turn must not publish another drawing or its prices.
const cross='profile diameter ductWidth ductHeight'
const room='width height depth gap spacing'
const beam='beamX beamZ beamW beamD drop'
const hood='hoodStyle hoodLength hoodRise hoodDepth hoodSizing hoodTop hoodTopDepth'
const hole='holeMode holeWidth holeDepth holeDia holeOffset holeFront'
const fitting='inWidth inDepth outWidth outDepth axial offsetX offsetZ lockX lockZ'
const site='startX wallGap ceilingGap legCount column siteBeam station blower'
const fan='exitWall roofLevel fanReach roofInlet openingWidth openingHeight'
function network(v:StudyDoc['values']){
 const keys=[]
 for(let i=1;i<=Number(v.legCount);i++)
  for(const key of ['way','span','size','high'])keys.push(key+i)
 for(let i=1;i<=8;i++){
  if(!v['parent'+i])continue
  for(const key of ['parent','kind','side','at','reach','outlet','tall','hoodOn'])keys.push(key+i)
  if(v['hoodOn'+i]==='On')for(const key of ['hoodLen','hoodDep','hoodRim'])keys.push(key+i)
 }
 return keys
}
function siteKeys(v:StudyDoc['values']){
 const fields=[cross,room,site,...network(v)]
 if(v.siteBeam==='On')fields.push(beam)
 if(v.column==='On')fields.push('columnX columnZ columnW columnD')
 if(v.blower!=='Off')fields.push(fan)
 if(v.station!=='Run'||fields.some(k=>k.startsWith('hoodOn')&&v[k]==='On'))fields.push(hood,'rimLevel')
 if(v.station==='Grill')fields.push('benchWidth benchDepth benchHeight')
 return fields
}
function estimateKeys(v:StudyDoc['values']){
 const fields=['selection addHood addReducer']
 if(v.selection==='By length')fields.push(cross,'straightLength')
 if(v.selection==='Pipe + sheet')fields.push(cross,'mixShape pipeMetres pipeTake sheetMetres sheetTake')
 if(v.addHood==='Yes')fields.push(hood,hole)
 if(v.addReducer==='Yes')fields.push(fitting)
 return fields
}
function keys(v:StudyDoc['values']){
 switch(v.task){
  case 'Site drawing':return siteKeys(v)
  case 'By length':return [cross,'straightLength']
  case 'Duct run':return [cross,room,'fromX fromZ toX toZ level beam',v.beam==='On'?beam:'']
  case 'Hood sheets':return [hood,hole]
  case 'Transition':return [fitting]
  case 'Estimate':return estimateKeys(v)
  default:throw Error('Unknown design')
 }
}
function values(v:StudyDoc['values']){
 return Object.fromEntries(['task',...keys(v).join(' ').trim().split(' ')].map(k=>[k,v[k]]))
}
function space(d:StudyDoc){
 if(!d.room||!['Duct run','Site drawing'].includes(String(d.values.task)))return
 const obstacles=d.room.obstacles.map(({min,max},i)=>({id:'o'+i,min,max}))
 return readSpace(JSON.stringify({format:'km.space',version:1,units:'m',id:'review',revision:0,plan:d.room.plan,obstacles}))
}
type Rows={sku:string;net:number;unit:string}[]
const lines=(rows:Rows)=>rows.map(r=>({name:r.sku,quantity:quantity(r.net)+' '+r.unit}))
function automatic(d:StudyDoc){
 const r=run(d),v=r.v
 if(!r.cost||r.cost.rows.some(row=>!row.cost))return
 return {business:v.quoteBusiness,scope:v.profile+' · '+r.profile.label+' · '+quantity(r.route.lengthM)+' m',
  items:lines(r.cost.rows),...sale(r.cost.total!,v.marginPct,v.taxPct),
  notes:['Automatic route. Confirm bend allowances, clearances and supports before ordering.']}
}
function estimate(v:V){
 const q=job(v)
 if(q.total===null)return
 return {business:v.quoteBusiness,scope:'Exhaust estimate · '+v.selection,items:lines(q.rows),
  beforeTax:q.total-q.tax,taxPct:v.taxPct,tax:q.tax,total:q.total,
  notes:['Individual components only. The purchased adapter is not drawn. Excludes site routing, supports and elbows.']}
}
function skin(v:V){
 const r=v.task==='Transition'?transition(v):canopy(v)
 if(!r.total)return
 return {business:v.quoteBusiness,scope:v.task,items:[{name:'Sheet',quantity:quantity(r.gross)+' m²'}],
  ...sale(r.total,v.marginPct,v.taxPct),notes:['Nominal sheet material only. Fabrication, mounting and installation excluded.']}
}
function pricing(d:StudyDoc):Quotation|undefined{
 const v=d.values as V
 switch(v.task){
  case 'Site drawing':return quote(v,drawing(d)).customer
  case 'By length':return quote(v).customer
  case 'Duct run':return automatic(d)
  case 'Estimate':return estimate(v)
  default:return skin(v)
 }
}
export function ductSnapshot(d:StudyDoc):Snapshot{
 const geometry={values:values(d.values),room:space(d)}
 let customer
 try{customer=pricing(d)}catch{/* Invalid percentages must not block design-only sharing. */}
 return {app:'duct',geometry,quote:customer}
}
export function readDuct(input:unknown):StudyDoc{
 const data=input as StudyDoc
 if(!data?.values||!Number.isInteger(data.values.legCount??0)||Number(data.values.legCount)>24)throw Error('Invalid spans')
 const clean=values(data.values)
 if(Object.values(clean).some(x=>x===undefined)||Object.keys(data.values).length!==Object.keys(clean).length)throw Error('Invalid geometry')
 const doc={id:'review',values:{...spec.defaults,...clean},room:space(data)}
 studyAdapter(spec).validate(doc)
 return doc
}
