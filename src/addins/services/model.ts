import {section,type StudySpec,type StudyDoc,type Report} from '../../sdk/studies'
import {estimate,type Rate,type Usage} from '../../sdk/estimate'
import {assemble} from '../../sdk/building'
import {cutout} from '../../sdk/floor'
import {planPassage} from '../../sdk/lanes'
import type {XYZ} from '../../sdk/contracts'
import type {SpaceFile} from '../../sdk/room-exchange'
import manifest from './manifest'
const defaults={width:6,depth:4,height:3,start:20,end:80,gap:40,duct:200,pipe:40,conduit:25,air:450,water:.5,
 conductors:3,wire:4,ductRate:1000,pipeRate:250,conduitRate:85,bendRate:150,waste:5}
type V=typeof defaults
const sections=[
 section('Room',['width','Width','m',2,40],['depth','Depth','m',2,40],['height','Height','m',2,10],
  ['start','Inlet depth','%',15,85],['end','Outlet depth','%',15,85],['gap','Clearance','mm',0,100]),
 section('Services',['duct','Duct diameter','mm',50,300],['pipe','Pipe diameter','mm',10,100],
  ['conduit','Conduit diameter','mm',10,100],['air','Airflow','m³/h',1,1e4],['water','Water flow','L/s',.01,50],
  ['conductors','Cable count','',1,50,1],['wire','Cable diameter','mm',1,50]),
 section('Rates',['ductRate','Duct','₹/m',0,1e5],['pipeRate','Pipe','₹/m',0,1e5],
  ['conduitRate','Conduit','₹/m',0,1e5],['bendRate','Per bend','₹',0,1e5],['waste','Length waste','%',0,100])]
function plan(doc:StudyDoc,v:V){
 const space:SpaceFile=doc.room??{id:doc.id,version:1,revision:0,units:'m',format:'km.space',
  plan:{width:v.width,depth:v.depth,height:v.height,cutWidth:.5,cutDepth:.5,shape:'Rectangle'},obstacles:[]}
 if((['width','depth','height'] as const).some(k=>space.plan[k]!==v[k]))throw Error('Detach before resizing.')
 assemble([{space,turn:0,x:0,z:0,level:0}])
 const obstacles=structuredClone(space.obstacles),b=cutout(space.plan)
 if(b)obstacles.push({id:'Room cut',min:b.center.map((x,i)=>x-b.size[i]/2) as XYZ,max:b.center.map((x,i)=>x+b.size[i]/2) as XYZ})
 return {space,obstacles}
}
function price(lines:ReturnType<typeof route>[],v:V){
 if(!lines.every(l=>l.resolved))return null
 const usage:Usage[]=[],rates:Record<string,Rate>={bend:{unit:'each',waste:0,paise:Math.round(v.bendRate*100)}}
 for(const l of lines){
  rates[l.id]={unit:'m',paise:Math.round(l.price*100),waste:v.waste}
  usage.push({part:l.id,sku:l.id,unit:'m',quantity:l.lengthM})
  if(l.bends)usage.push({part:l.id,sku:'bend',unit:'each',quantity:l.bends})
 }
 const card={version:1 as const,currency:'INR' as const,source:'Local service rates v1',date:'2026-12-24',rates}
 const {rows,total}=estimate(usage,card,{tax:0,labor:0,target:0,delivery:0})
 return {card,rows,total}
}
type Run={id:string;level:number;diameter:number;price:number;demand:number;unit:string}
function route(v:V,obstacles:SpaceFile['obstacles'],r:Run){
 const {width,height,depth}=v,y=height*r.level
 const line=planPassage({width,height,depth,from:[.3,y,v.start*depth/100],to:[width-.3,y,v.end*depth/100],
  obstacles,radiusM:r.diameter/2000,gapM:v.gap/1000})
 return {...line,...r,y,ratio:r.demand/(Math.PI*(r.diameter/2000)**2)}
}
export function network(doc:StudyDoc){
 const v=doc.values as V,{space,obstacles}=plan(doc,v)
 const lines=[
  route(v,obstacles,{id:'Duct',level:.8,diameter:v.duct,price:v.ductRate,demand:v.air/3600,unit:'m/s'}),
  route(v,obstacles,{id:'Water',level:.2,diameter:v.pipe,price:v.pipeRate,demand:v.water/1000,unit:'m/s'}),
  route(v,obstacles,{id:'Conduit',level:.5,diameter:v.conduit,price:v.conduitRate,demand:v.conductors*Math.PI*(v.wire/2000)**2*100,unit:'% fill'})]
 return {space,obstacles,lines,cost:lines[2].ratio>=100?null:price(lines,v),method:'Service layout 1. Uniform bore and envelope diameter. No pressure, ampacity, slope or code approval.'}
}
function calculate(d:StudyDoc):Report{
 const details=network(d),{cost,lines}=details
 const warnings=lines.filter(l=>!l.resolved).map(l=>l.id+' blocked by '+l.blockers.join(', ')+'. Estimate withheld.')
 if(lines[2].ratio>=100)warnings.push('Cable area fills or exceeds the conduit. Review the diameter.')
 return {details,warnings,summary:[...lines.map(l=>[l.id,l.resolved?l.lengthM.toFixed(2)+' m':'Blocked'] as [string,string]),
  ['Materials',cost?'₹'+(cost.total!/100).toFixed(2):'Withheld']],
  rows:[['Service','Level m','Bore mm','Bends','Velocity or fill','Length m'],...lines.map(l=>[l.id,l.y,l.diameter,l.bends,l.ratio.toFixed(2)+' '+l.unit,l.lengthM])]}
}
export const spec:StudySpec={manifest,sections,defaults,calculate,presets:{
 'Straight runs':{start:50,end:50},'Offset runs':{start:20,end:80},'Reverse offset':{start:80,end:20}},
 importRoom:({plan:p})=>({width:p.width,depth:p.depth,height:p.height})}
