import {shopDefaults,shopSections,shopVisible} from './fabrication-fields'
export {shopDefaults} from './fabrication-fields'
import {airDefaults,airSections,airVisible,checkCoefficients} from './air-fields'
export {airDefaults} from './air-fields'
import {networkDefaults,networkSections,networkVisible} from './network'
export {networkDefaults} from './network'
import {selectionFields,selectionDefaults,ratings} from './selection'
import {routeDefaults,blowerDefaults,blowerFields,indoorDefaults,siteDefaults,siteSections,siteVisible} from './site-fields'
import {siteReport} from './site-plan'
import {checkRates,elbows} from './rules'
import {hangers} from './hangers'
import {section,type Report,type StudyDoc,type StudySpec} from '../../sdk/studies'
import {airLoss,fanPoint} from '../../sdk/airflow'
import {planPassage} from '../../sdk/lanes'
import {cutout} from '../../sdk/floor'
import type {Obstruction} from '../../sdk/routing'
import type {XYZ} from '../../sdk/contracts'
import {added,profileFields,priceFields,visible,crossSection,pricing} from './section'
import {hoodKeys,hoodDefaults,hoodSections,hoodReport,hoodVisible,selectSize} from './hood'
import type {Changes} from '../../sdk/studio'
import {transitionFields,transitionDefaults,transitionKeys,transitionVisible,transitionReport,choose} from './transition'
import {jobKeys,jobSections,jobDefaults,jobReport,jobVisible} from './job'
import manifest from './manifest'
const legacy={width:6,depth:4,height:3,fromX:.5,fromZ:2,toX:5.5,toZ:2,level:2.45,diameter:250,gap:75,
 beam:'On',beamX:3,beamZ:2,beamW:.4,beamD:2,drop:.65,flow:750,darcy:.02,rho:1.2,elbow:.35,terminal:1,
 target:5,fanPa:200,free:1250,gauge:.8,seam:25,spacing:1.8,metal:110,elbowRate:500,supportRate:300}
const v2={...legacy,...added}
const measured={task:'Duct run',straightLength:5,...hoodDefaults}
const v3={...v2,...measured}
const v4={...v3,...transitionDefaults}
const v5={...v4,...jobDefaults}
export const extras={...measured,...transitionDefaults,...jobDefaults,...siteDefaults}
const v6={...v5,...indoorDefaults}
const v7={...v6,...routeDefaults}
const v8={...v2,...extras}
export const quoteDefaults={quoteBusiness:'KerfMesh',marginPct:0}
const quoteFields=section('Quote',['marginPct','Gross margin','%',0,95])
quoteFields.fields.unshift({id:'quoteBusiness',label:'Business name',target:'study',path:['Quote'],type:'text',unit:''})
const v9={...v8,...quoteDefaults}
const v10={...v9,...networkDefaults}
const v11={...v10,...airDefaults}
const defaults={...v11,...shopDefaults}
export const sizes=[100,125,150,160,180,200,225,250,280,315,355,400,450,500,560,630,710,800]
export type V=typeof defaults
const sections=[section('Design',['task','Design',['Duct run','Site drawing','By length','Hood sheets','Transition','Estimate']]),...siteSections,blowerFields,selectionFields,...jobSections,quoteFields,...networkSections,...airSections,...shopSections,
 section('Length',['straightLength','Measured length','m',.001,1000]),profileFields,priceFields,...transitionFields,...hoodSections,
 section('Route',['fromX','Inlet X','m',0,30],['fromZ','Inlet Z','m',0,30],['toX','Outlet X','m',0,30],
  ['toZ','Outlet Z','m',0,30],['level','Centre height','m',.1,10],['spacing','Max spacing','m',.5,5],['gap','Clearance','mm',0,500]),
 section('Room',['width','Width','m',2,30],['depth','Depth','m',2,30],['height','Height','m',2,10],
  ['beam','Overhead beam',['On','Off']],['beamX','Centre X','m',0,30],['beamZ','Centre Z','m',0,30],
  ['beamW','Beam width','m',.05,10],['beamD','Beam depth','m',.05,10],['drop','Drop','m',.05,5]),
 section('Air',['flow','Demand','m³/h',1,20000],['target','Speed target','m/s',.1,30],['rho','Air density','kg/m³',.5,2],
  ['darcy','Darcy factor','',.001,.2],['elbow','Elbow K','',0,10],['terminal','Terminal K','',0,100],
  ['fanPa','Fan shutoff','Pa',0,10000],['free','Free flow','m³/h',0,50000])]
function blockers(v:V,room:StudyDoc['room']){
 const items:Obstruction[]=[...(room?.obstacles??[])]
 if(room){
  if((['width','depth','height'] as const).some(k=>room.plan[k]!==v[k]))throw Error('Detach the room before resizing it.')
  const b=cutout(room.plan)
  if(b)items.push({id:'Room cut',min:b.center.map((n,i)=>n-b.size[i]/2) as XYZ,max:b.center.map((n,i)=>n+b.size[i]/2) as XYZ})
 }
 if(v.beam==='On'){
  const min:XYZ=[v.beamX-v.beamW/2,v.height-v.drop,v.beamZ-v.beamD/2]
  const max:XYZ=[min[0]+v.beamW,v.height,min[2]+v.beamD]
  if(Math.min(...min)<0||max[0]>v.width||max[2]>v.depth)throw Error('Keep the beam inside the room.')
  items.push({id:'Beam',min,max})
 }
 return items
}
function measure(points:XYZ[],v:V,obstacles:Obstruction[],profile:ReturnType<typeof crossSection>){
 const widthMm=profile.blankMm
 return points.slice(1).map((b,i)=>{
  const a=points[i],lengthM=Math.hypot(b[0]-a[0],b[2]-a[2])
  const span={id:'S'+(i+1),start:a,end:b,lengthM,widthMm,sheetM2:lengthM*widthMm/1000,massKg:lengthM*profile.kgM}
  return {...span,...hangers(span,{...v,sectionHeight:profile.height},obstacles)}
 })
}
export function run(doc:StudyDoc){
 const v=doc.values as V
 const profile=crossSection(v)
 const obstacles=blockers(v,doc.room)
 const route=planPassage({width:v.width,height:v.height,depth:v.depth,obstacles,radiusM:profile.width/2000,halfHeightM:profile.height/2000,gapM:v.gap/1000,
  from:[v.fromX,v.level,v.fromZ],to:[v.toX,v.level,v.toZ]})
 const segments=measure(route.points,v,obstacles,profile)
 const massKg=segments.reduce((a,s)=>a+s.massKg,0),supports=segments.flatMap(s=>s.supports)
 const air={lengthM:route.lengthM,diameterM:profile.hydraulicM,areaM2:profile.areaM2,bends:route.bends,flowM3s:v.flow/3600,density:v.rho,darcy:v.darcy,elbowK:v.elbow,endK:v.terminal}
 const loss=airLoss(air),fan=fanPoint(air,v.fanPa,v.free/3600)
 const suggested=profile.round?sizes.find(d=>v.flow/3600/(Math.PI*(d/2000)**2)<=v.target):undefined
 const supportsClear=route.resolved&&segments.every(s=>s.resolved)
 const extra=segments.reduce((total,s)=>total+s.extra,0)
 const steelN=supports.reduce((total,p)=>total+p.steelN,0)
 const cost=supportsClear?pricing(v,profile,route.lengthM,route.bends,supports.length):undefined
 const rules=checkRates(air.flowM3s,fan,supportsClear),fittings=elbows(route.points,air,loss.dynamicPa)
 return {profile,sheetM2:profile.blankMm/1000*route.lengthM,rules,fittings,supportsClear,extra,steelN,v,obstacles,route,segments,massKg,supports,loss,fan,suggested,cost,assumptions:'Nominal sections and centreline lengths. Constant Darcy and K, no leakage. No bend takeouts. Compare the specified reference editions separately.'}
}
function warnings(r:ReturnType<typeof run>){
 const w=[]
 if(!r.route.resolved)w.push('Blocked by '+r.route.blockers.join(', ')+'. No clear direct or single detour found. Cost withheld.')
 else if(!r.supportsClear)w.push('Duct path clear but ceiling drops are blocked. Check the support schedule. Cost withheld.')
 if(r.extra)w.push('Extra supports to avoid overhead obstacles · '+r.extra+'. Check all attachments.')
 if(!r.fan)w.push('Fan operating point unavailable. Enter both fan values.')
 else if(!r.fan.meetsDemand)w.push('Estimated fan flow is below demand.')
 if(r.loss.speedMps>r.v.target)w.push('Above target air speed.')
 if(r.segments.some(s=>s.lengthM<r.profile.width/1000))w.push('Short segment. Check elbow dimensions before fabrication.')
 return w
}
const straightIds=new Set([profileFields,priceFields].flatMap(s=>s.fields.map(f=>f.id)))
function fanVisible(id:string,v:Changes){
  if(['flow','darcy','rho','elbow','terminal'].includes(id))return true
  if(['free','fanPa','supplierPrice'].includes(id))return v.fanChoice==='Supplier curve'
  const price=ratings.find(r=>r.price===id)
  if(price)return price.name===v.fanChoice
  if(Object.hasOwn(selectionDefaults,id))return true
}
function quoteField(id:string,task:Changes[string]){
 const quoting=task==='Site drawing'||task==='By length'
 if(Object.hasOwn(quoteDefaults,id))return quoting
 if(quoting&&['fabrication','freight','taxPct'].includes(id))return true
}
function display(id:string,v:Changes){
 if(v.task==='Site drawing'&&['beamX','beamZ','beamW','beamD','drop'].includes(id))return v.siteBeam==='On'
 return shopVisible(id,v)??airVisible(id,v)??networkVisible(id,v)??quoteField(id,v.task)??modeVisible(id,v)
}
function modeVisible(id:string,v:Changes){
 const active=v.task==='Site drawing'&&v.blower!=='Off'
 if(active){
  const result=fanVisible(id,v)
  if(result!==undefined)return result
 }
 if(Object.hasOwn(blowerDefaults,id))return active&&id!=='blower'
 if(v.task==='Site drawing')return siteVisible(id,v)
 if(Object.hasOwn(siteDefaults,id))return false
 if(v.task==='Estimate')return jobVisible(id,v)
 if(jobKeys.has(id))return false
 return designFields(id,v)
}
function designFields(id:string,v:Changes){
 if(v.task==='Transition')return transitionVisible(id,v)
 if(transitionKeys.has(id))return false
 if(v.task==='Hood sheets')return hoodKeys.has(id)&&hoodVisible(id,v)
 if(id==='straightLength')return v.task==='By length'
 if(v.task==='By length'&&(!straightIds.has(id)||['elbowRate','supportRate'].includes(id)))return false
 return !hoodKeys.has(id)&&visible(id,v)
}
export function straight(v:V){
 const profile=crossSection(v),lengthM=v.straightLength
 return {profile,v,route:{lengthM},sheetM2:profile.blankMm/1000*lengthM,massKg:profile.kgM*lengthM,
  cost:pricing(v,profile,lengthM,0,0)}
}
function straightReport(v:V):Report{
 const r=straight(v),p=r.profile
 return {details:r,warnings:[],summary:[['Length',v.straightLength+' m'],
  [p.pipe?'Pipe':'Sheet',p.pipe?p.label:r.sheetM2.toFixed(3)+' m²'],['Mass',r.massKg.toFixed(2)+' kg'],
  ['Estimate','₹'+(r.cost.total!/100).toFixed(2)]],
  rows:[['Profile','Size','Material','Run m','Blank mm','Sheet m²','Mass kg','Total INR'],
   [v.profile,p.label,v.material,v.straightLength,p.pipe?'':p.blankMm,p.pipe?'':r.sheetM2,r.massKg,r.cost.total!/100]]}
}
function calculate(d:StudyDoc):Report{
 checkCoefficients(d.values)
 const v=d.values as V
 if(v.task==='Site drawing')return siteReport(d)
 if(v.task==='Estimate')return jobReport(v)
 if(v.task==='Transition')return transitionReport(v)
 if(v.task==='Hood sheets')return hoodReport(v)
 if(v.task==='By length')return straightReport(v)
 const r=run(d)
 return {details:r,warnings:warnings(r),summary:[['Centreline',r.route.lengthM.toFixed(2)+' m'],['Elbows',String(r.route.bends)],
  ['Speed',r.loss.speedMps.toFixed(2)+' m/s'],['Loss',r.loss.totalPa.toFixed(1)+' Pa'],
  ['Estimate',r.cost?'₹'+(r.cost.total!/100).toFixed(2):'Blocked']],
  rows:[['Section','Profile','Size','Material','Length m','Blank mm','Sheet m²','Mass kg','Supports','Route'],
   ...r.segments.map(s=>[s.id,r.v.profile,r.profile.label,r.v.material,s.lengthM,r.profile.pipe?'':s.widthMm,
    r.profile.pipe?'':s.sheetM2,s.massKg,s.supports.length,r.supportsClear?'Candidate':'Blocked'])]}
}
function migrate(values:Changes,from:number){
 const prior=[legacy,v2,v3,v4,v5,v6,v7,v8,v9,v10,v11][from-1]
 const keys=Object.keys(prior)
 if(!values||Object.keys(values).length!==keys.length||!keys.every(k=>Object.hasOwn(values,k)))throw Error('Invalid legacy duct study.')
 const tasks=['Duct run','Hood sheets','By length']
 if(from>=4)tasks.push('Transition')
 if(from>=6)tasks.push('Site drawing')
 if(from>=5)tasks.push('Estimate')
 if(from>=3&&!tasks.includes(String(values.task)))throw Error('Invalid legacy mode.')
 return {...added,...extras,...blowerDefaults,...quoteDefaults,...networkDefaults,...airDefaults,...shopDefaults,...values}
}
export const spec:StudySpec={manifest,sections,defaults,calculate,visible:display,modeField:'task',version:12,
 select(id,value,values){
  return transitionKeys.has(id)?choose(id,value,values):selectSize(id,value,values)
 },
 migrateValues:migrate,
 presets:{'Straight run':{beam:'Off',fromZ:.5,toZ:.5},'Beam detour':{beam:'On',level:2.45,fromX:.5,toX:5.5,fromZ:2,toZ:2},'Lower run':{level:1.95}},
 importRoom:({plan:p})=>({width:p.width,depth:p.depth,height:p.height,level:+(p.height-.35).toFixed(4),
  fromX:.35,toX:p.width-.35,fromZ:p.depth*.4,toZ:p.depth*.4,beam:'Off',gap:75})}
