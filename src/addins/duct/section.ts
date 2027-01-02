import {estimate,type Rate,type Usage} from '../../sdk/estimate'
import type {Changes} from '../../sdk/studio'
import {section} from '../../sdk/studies'

export const added={profile:'Round sheet',ductWidth:300,ductHeight:200,material:'Steel',density:7850,
 rateBasis:'Per kg',areaRate:800,pipeRate:900,pipeMass:4,waste:0,installRate:0}
function profile(){
 const profile=section('Section',
 ['profile','Profile',['Round sheet','Square sheet','Rectangular sheet','Round pipe']],
 ['diameter','Diameter','mm',80,800],['ductWidth','Width / side','mm',80,1600],
 ['ductHeight','Height','mm',80,1600],['gauge','Thickness','mm',.3,3],['seam','Total seam','mm',0,100],
 ['pipeMass','Pipe mass','kg/m',.01,500])
 profile.fields.splice(1,0,{id:'material',label:'Material',target:'study',path:['Section'],type:'text',unit:''})
 return profile
}
export const profileFields=/* @__PURE__ */profile()
export const priceFields=section('Rates',
 ['rateBasis','Sheet rate',['Per kg','Per m²']],['density','Density','kg/m³',100,25000],
 ['metal','Material','₹/kg',0,5000],['areaRate','Material','₹/m²',0,100000],
 ['pipeRate','Pipe','₹/m',0,100000],['waste','Extra stock','%',0,100],
 ['installRate','Installation','₹/m',0,100000],['elbowRate','Elbow','₹',0,50000],['supportRate','Support','₹',0,50000])
export function visible(id:string,v:Changes){
 const pipe=v.profile==='Round pipe',round=String(v.profile).startsWith('Round')
 if(id==='diameter')return round
 if(id==='ductWidth')return !round
 if(id==='ductHeight')return v.profile==='Rectangular sheet'
 if(['pipeRate','pipeMass'].includes(id))return pipe
 if(['seam','gauge','density','rateBasis'].includes(id))return !pipe
 if(['areaRate','metal'].includes(id))return !pipe&&id===(v.rateBasis==='Per kg'?'metal':'areaRate')
 return true
}
type Settings=typeof added & {diameter:number;gauge:number;seam:number;metal:number;elbowRate:number;supportRate:number}
function sectionLabel(round:boolean,w:number,h:number){return round?'Ø'+w+' mm':w+' × '+h+' mm'}
function sheetRate(v:Settings,kgM2:number){return v.rateBasis==='Per kg'?v.metal*kgM2:v.areaRate}
function dimensions(v:Settings,local?:{width:number;height:number}){
 const pipe=v.profile==='Round pipe',round=String(v.profile).startsWith('Round')
 const width=local?.width??(round?v.diameter:v.ductWidth)
 const height=v.profile==='Rectangular sheet'?local?.height??v.ductHeight:width
 return {pipe,round,width,height}
}
export function crossSection(v:Settings,local?:{width:number;height:number}){
 const {pipe,round,width,height}=dimensions(v,local)
 const label=sectionLabel(round,width,height)
 const areaM2=(round?Math.PI*width**2/4:width*height)/1e6
 const hydraulicM=(round?width:2*width*height/(width+height))/1000
 const perimeterMm=round?Math.PI*width:2*(width+height)
 // Nominal dimensions. The seam quantity is the combined allowance across all longitudinal seams.
 const blankMm=pipe?0:perimeterMm+v.seam
 const kgM2=v.gauge*v.density/1000
 const kgM=pipe?v.pipeMass:blankMm/1000*kgM2
 const areaRate=sheetRate(v,kgM2)
 return {pipe,round,width,height,label,areaM2,hydraulicM,perimeterMm,blankMm,kgM,
  unitRate:pipe?v.pipeRate:areaRate}
}
// A network supplies its combined net stock (metres of pipe or square metres
// of sheet). Installation still follows the full centreline, including tapers.
export function pricing(v:Settings,profile:ReturnType<typeof crossSection>,length:number,bends:number,supports:number,netStock?:number){
 const usage:Usage[]=[],rates:Record<string,Rate>={}
 function line(sku:string,quantity:number,unit:Usage['unit'],rate:number,waste=0){
  if(!quantity)return
  usage.push({part:'Run',sku,quantity,unit})
  rates[sku]={paise:Math.round(rate*100),unit,waste}
 }
 if(profile.pipe)line('Pipe',netStock??length,'m',profile.unitRate,v.waste)
 else line('Sheet',netStock??profile.blankMm/1000*length,'m²',profile.unitRate,v.waste)
 line('Elbow',bends,'each',v.elbowRate)
 line('Support',supports,'each',v.supportRate)
 if(v.installRate)line('Installation',length,'m',v.installRate)
 const {rows,total}=estimate(usage,{version:1,currency:'INR',date:'2026-12-25',source:'Local study rates',rates},
  {labor:0,tax:0,target:0,delivery:0})
 return {rows,total}
}
