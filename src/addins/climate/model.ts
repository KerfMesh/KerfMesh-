import {section,type StudyDoc,type Report,type StudySpec} from '../../sdk/studies'
import {daylight,thermal,ventilation} from '../../sdk/environment'
import manifest from './manifest'
const defaults={variation:10,area:10,thickness:100,conductivity:.2,delta:20,diameter:200,length:10,pressure:100,free:720,
 radius:1,height:2,transmission:70,sky:10000}
const sections=[
 section('Wall',['variation','Input variation','%',0,100],['area','Area','m²',.01,10000],['thickness','Thickness','mm',1,5000],
  ['conductivity','Conductivity','W/mK',.001,1000],['delta','Inside minus outside','K',-100,100]),
 section('Ventilation',['diameter','Bore','mm',10,3000],['length','Straight length','m',.1,500],
  ['pressure','Fan shutoff','Pa',1,5000],['free','Free delivery','m³/h',1,1e5]),
 section('Roof light',['radius','Radius','m',.01,50],['height','Sensor distance','m',.1,100],
  ['transmission','Transmission','%',0,100],['sky','Diffuse horizontal','lx',1,200000])]
export function study(doc:StudyDoc){
 const v=doc.values as typeof defaults,f=v.variation/100
 const wall=thermal([{thicknessM:v.thickness/1000,conductivityWmK:v.conductivity,source:'Local wall inputs v1'}],v.area,v.delta,f)
 const duct=ventilation({diameterM:v.diameter/1000,lengthM:v.length,flowM3s:v.free/3600,density:1.2,darcy:.02,
  bends:0,elbowK:0,endK:1},v.pressure,v.free/3600,f)
 const sky=daylight(v.radius,v.height,v.transmission/100,v.sky,f)
 return {wall,duct,sky}
}
const fmt=(n:number)=>String(+n.toPrecision(5))
function calculate(doc:StudyDoc):Report{
 const details=study(doc),{wall,duct,sky}=details
 const range=(name:string,r:typeof wall.heatW,m=1)=>[name,r.low*m,r.estimate*m,r.high*m]
 return {details,warnings:['Independent ideal models. Variation changes one input per model. These ranges are sensitivity checks only.'],
  summary:[['Outward heat',fmt(wall.watts)+' W'],['Fan flow',fmt(duct.point.flowM3s*3600)+' m³/h'],
   ['Illuminance',fmt(sky.illuminanceLux.estimate)+' lx'],['Variation','±'+doc.values.variation+'%']],
  rows:[['Study','Low','Nominal','High'],range('Heat · W',wall.heatW),range('Air · m³/h',duct.flowM3s,3600),range('Light · lx',sky.illuminanceLux)]}
}
export const spec:StudySpec={manifest,defaults,sections,calculate,presets:{'Reference room':defaults,
 'Hot exterior':{...defaults,delta:-15,sky:25000},'Deep shaft':{...defaults,height:5,length:24}}}
