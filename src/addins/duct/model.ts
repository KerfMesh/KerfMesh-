import {checkRates,elbows} from './rules'
import {hangers} from './hangers'
import {section,type Report,type StudyDoc,type StudySpec} from '../../sdk/studies'
import {airLoss,fanPoint} from '../../sdk/airflow'
import {planPassage} from '../../sdk/lanes'
import {cutout} from '../../sdk/floor'
import type {Obstruction} from '../../sdk/routing'
import type {XYZ} from '../../sdk/contracts'
import {estimate} from '../../sdk/estimate'
import manifest from './manifest'
const defaults={width:6,depth:4,height:3,fromX:.5,fromZ:2,toX:5.5,toZ:2,level:2.45,diameter:250,gap:75,
 beam:'On',beamX:3,beamZ:2,beamW:.4,beamD:2,drop:.65,flow:750,darcy:.02,rho:1.2,elbow:.35,terminal:1,
 target:5,fanPa:200,free:1250,gauge:.8,seam:25,spacing:1.8,metal:110,elbowRate:500,supportRate:300}
const sizes=[100,125,150,160,180,200,225,250,280,315,355,400,450,500,560,630,710,800]
type V=typeof defaults
const sections=[
 section('Route',['fromX','Inlet X','m',0,30],['fromZ','Inlet Z','m',0,30],['toX','Outlet X','m',0,30],
  ['toZ','Outlet Z','m',0,30],['level','Centre height','m',.1,10],['diameter','Diameter','mm',80,800],['gap','Clearance','mm',0,500]),
 section('Room',['width','Width','m',2,30],['depth','Depth','m',2,30],['height','Height','m',2,10],
  ['beam','Overhead beam',['On','Off']],['beamX','Centre X','m',0,30],['beamZ','Centre Z','m',0,30],
  ['beamW','Beam width','m',.05,10],['beamD','Beam depth','m',.05,10],['drop','Drop','m',.05,5]),
 section('Air',['flow','Demand','m³/h',1,20000],['target','Speed target','m/s',.1,30],['rho','Air density','kg/m³',.5,2],
  ['darcy','Darcy factor','',.001,.2],['elbow','Elbow K','',0,10],['terminal','Terminal K','',0,100],
  ['fanPa','Fan shutoff','Pa',0,10000],['free','Free flow','m³/h',0,50000]),
 section('Supply',['gauge','Thickness','mm',.3,3],['seam','Seam allowance','mm',0,100],['spacing','Max spacing','m',.5,5],
  ['metal','Steel rate','₹/kg',0,5000],['elbowRate','Elbow','₹',0,50000],['supportRate','Support','₹',0,50000])]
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
function measure(points:XYZ[],v:V,obstacles:Obstruction[]){
 const widthMm=Math.PI*v.diameter+v.seam
 return points.slice(1).map((b,i)=>{
  const a=points[i],lengthM=Math.hypot(b[0]-a[0],b[2]-a[2])
  const span={id:'S'+(i+1),start:a,end:b,lengthM,widthMm,massKg:lengthM*widthMm*v.gauge*.00785}
  return {...span,...hangers(span,v,obstacles)}
 })
}
function pricing(v:V,mass:number,bends:number,supports:number){
 const lines=[['Steel',mass,v.metal],['Elbow',bends,v.elbowRate],['Support',supports,v.supportRate]] as const
 // Use the common contract for sheet area, converted from steel mass by thickness.
 const kgM2=v.gauge*7.85
 const usage=lines.filter(([,n])=>n).map(([sku,n])=>({part:'Run',sku,quantity:sku==='Steel'?n/kgM2:n,unit:sku==='Steel'?'m²' as const:'each' as const}))
 const rates=Object.fromEntries(lines.map(([sku,,p])=>[sku,{paise:Math.round(100*p*(sku==='Steel'?kgM2:1)),unit:sku==='Steel'?'m²' as const:'each' as const,waste:0}]))
 const {rows,total}=estimate(usage,{version:1,currency:'INR',date:'2026-12-24',source:'Illustrative local unit rates',rates},{labor:0,tax:0,target:0,delivery:0})
 return {rows,total}
}
export function run(doc:StudyDoc){
 const v=doc.values as V
 const obstacles=blockers(v,doc.room)
 const route=planPassage({width:v.width,height:v.height,depth:v.depth,obstacles,radiusM:v.diameter/2000,gapM:v.gap/1000,
  from:[v.fromX,v.level,v.fromZ],to:[v.toX,v.level,v.toZ]})
 const segments=measure(route.points,v,obstacles)
 const massKg=segments.reduce((a,s)=>a+s.massKg,0),supports=segments.flatMap(s=>s.supports)
 const air={lengthM:route.lengthM,diameterM:v.diameter/1000,bends:route.bends,flowM3s:v.flow/3600,density:v.rho,darcy:v.darcy,elbowK:v.elbow,endK:v.terminal}
 const loss=airLoss(air),fan=fanPoint(air,v.fanPa,v.free/3600)
 const suggested=sizes.find(d=>v.flow/3600/(Math.PI*(d/2000)**2)<=v.target)
 const supportsClear=route.resolved&&segments.every(s=>s.resolved)
 const extra=segments.reduce((total,s)=>total+s.extra,0)
 const steelN=supports.reduce((total,p)=>total+p.steelN,0)
 const cost=supportsClear?pricing(v,massKg,route.bends,supports.length):undefined
 const rules=checkRates(air.flowM3s,fan,supportsClear),fittings=elbows(route.points,air,loss.dynamicPa)
 return {rules,fittings,supportsClear,extra,steelN,v,obstacles,route,segments,massKg,supports,loss,fan,suggested,cost,assumptions:'Example 1. Constant Darcy and K, no leakage. Steel 7850 kg/m³. Centreline allowances only. Compare the specified reference editions separately.'}
}
function warnings(r:ReturnType<typeof run>){
 const w=[]
 if(!r.route.resolved)w.push('Blocked by '+r.route.blockers.join(', ')+'. No clear direct or single detour found. Cost withheld.')
 else if(!r.supportsClear)w.push('Duct path clear but ceiling drops are blocked. Check the support schedule. Cost withheld.')
 if(r.extra)w.push('Extra supports to avoid overhead obstacles · '+r.extra+'. Check all attachments.')
 if(!r.fan)w.push('Fan operating point unavailable. Enter both fan values.')
 else if(!r.fan.meetsDemand)w.push('Estimated fan flow is below demand.')
 if(r.loss.speedMps>r.v.target)w.push('Above target air speed.')
 if(r.segments.some(s=>s.lengthM<r.v.diameter/1000))w.push('Short segment. Check elbow dimensions before fabrication.')
 return w
}
function calculate(d:StudyDoc):Report{
 const r=run(d)
 return {details:r,warnings:warnings(r),summary:[['Centreline',r.route.lengthM.toFixed(2)+' m'],['Elbows',String(r.route.bends)],
  ['Speed',r.loss.speedMps.toFixed(2)+' m/s'],['Loss',r.loss.totalPa.toFixed(1)+' Pa'],
  ['Materials',r.cost?'₹'+(r.cost.total!/100).toFixed(0):'Blocked']],
  rows:[['Section','Length m','Blank width mm','Steel kg','Supports','Route'],...r.segments.map(s=>[s.id,s.lengthM,s.widthMm,s.massKg,s.supports.length,r.supportsClear?'Candidate':'Blocked'])]}
}
export const spec:StudySpec={manifest,sections,defaults,calculate,
 presets:{'Straight run':{beam:'Off',fromZ:.5,toZ:.5},'Beam detour':{...defaults},'Lower run':{level:1.95}},
 importRoom:({plan:p})=>({width:p.width,depth:p.depth,height:p.height,level:+(p.height-.35).toFixed(4),
  fromX:.35,toX:p.width-.35,fromZ:p.depth*.4,toZ:p.depth*.4,beam:'Off',diameter:250,gap:75})}
