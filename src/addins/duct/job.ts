import {estimate,type Rate,type Usage,type Card} from '../../sdk/estimate'
import {section,type Report} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'
import {crossSection,visible,priceFields,profileFields} from './section'
import {canopy} from './hood'
import {transition} from './transition'
import type {V} from './model'

export const jobDefaults={selection:'By length',addHood:'No',addReducer:'No',mixShape:'Square sheet',
 pipeMetres:2,sheetMetres:3,pipeTake:0,sheetTake:0,adapterPrice:450,
 fabrication:0,freight:0,discountPct:0,reservePct:0,taxPct:0}
export const jobSections=[
 section('Scope',['selection','Run',['By length','Pipe + sheet','No run']],
  ['addHood','Canopy',['No','Yes']],['addReducer','Rectangular fitting',['No','Yes']]),
 section('Mixed run',['mixShape','Sheet type',['Square sheet','Rectangular sheet']],
  ['pipeMetres','Pipe span','m',.001,1000],['pipeTake','Pipe takeout','mm',0,10000],
  ['sheetMetres','Sheet span','m',.001,1000],['sheetTake','Sheet takeout','mm',0,10000],
  ['adapterPrice','Round adapter','₹',0,500000]),
 section('Charges',['fabrication','Labour','₹',0,10000000],['freight','Delivery','₹',0,10000000],
  ['discountPct','Discount','%',0,100],['reservePct','Contingency','%',0,100],['taxPct','Tax','%',0,100])]
export const jobKeys=new Set(Object.keys(jobDefaults))
function ids(...sections:ReturnType<typeof section>[]){
 return new Set(sections.flatMap(s=>s.fields.map(f=>f.id)))
}
const sharedIds=/* @__PURE__ */ids(profileFields,priceFields)
const mixedIds=/* @__PURE__ */ids(jobSections[1])
export function jobVisible(id:string,v:Changes){
 const mix=v.selection==='Pipe + sheet'
 if(mixedIds.has(id))return mix
 if(jobKeys.has(id))return true
 if(id==='straightLength')return v.selection==='By length'
 if(!sharedIds.has(id)||v.selection==='No run'||['elbowRate','supportRate'].includes(id))return false
 if(!mix)return visible(id,v)
 if(id==='profile')return false
 return ['diameter','pipeRate','pipeMass'].includes(id)||visible(id,{...v,profile:v.mixShape})
}
function leg(v:V,profile:string,span:number,take:number){
 const net=span-take/1000,p=crossSection({...v,profile})
 if(net<.001-1e-9)throw Error('Takeout must leave at least 1 mm of '+profile.toLowerCase()+'.')
 return {profile,p,span,take,net,mass:net*p.kgM,sheet:net*p.blankMm/1000}
}
function lengths(v:V){
 if(v.selection==='No run')return []
 if(v.selection==='By length')return [leg(v,v.profile,v.straightLength,0)]
 return [leg(v,'Round pipe',v.pipeMetres,v.pipeTake),leg(v,v.mixShape,v.sheetMetres,v.sheetTake)]
}
export const example:Changes={...jobDefaults,selection:'Pipe + sheet',diameter:250,ductWidth:300,seam:0,
 pipeRate:900,areaRate:800,rateBasis:'Per m²',waste:0,installRate:0}
const paise=(n:number)=>Math.round(n*100)
function selectedSkins(v:V){
 const skins=[]
 if(v.addHood==='Yes')skins.push({name:'Canopy',r:canopy(v)})
 if(v.addReducer==='Yes')skins.push({name:'Rectangular fitting',r:transition(v)})
 return skins
}
function addRuns(v:V,legs:ReturnType<typeof lengths>,line:Line){
 for(const l of legs){
  if(l.p.pipe)line('Pipe',l.net,'m',l.p.unitRate,v.waste)
  else line('Duct sheet',l.sheet,'m²',l.p.unitRate,v.waste)
 }
 if(legs.length===2)line('Round adapter',1,'each',v.adapterPrice)
 const length=legs.reduce((a,b)=>a+b.net,0)
 if(v.installRate&&length)line('Installation',length,'m',v.installRate)
 return length
}
type Line=(sku:string,quantity:number,unit:Usage['unit'],rate:number,waste?:number)=>void
export function job(v:V){
 return priceRun(v,selectedSkins(v))
}
export function priceRun(v:V,skins:ReturnType<typeof selectedSkins>){
 const legs=lengths(v)
 const usage:Usage[]=[],rates:Record<string,Rate>={}
 const line:Line=(sku,quantity,unit,rate,waste=0)=>{
  usage.push({part:sku,sku,quantity,unit})
  if(paise(rate)>0)rates[sku]={unit,paise:paise(rate),waste}
 }
 const length=addRuns(v,legs,line)
 for(const s of skins)line(s.name,s.r.gross,'m²',s.r.price/100,v.hoodWaste)
 const card:Card={version:1,currency:'INR',source:'Local estimate',date:'2026-12-25',rates}
 const charges={labor:paise(v.fabrication),delivery:paise(v.freight),target:0,tax:v.taxPct,
  discount:v.discountPct,contingency:v.reservePct}
 const {rows,subtotal,reduction,reserve,tax,total,missing}=estimate(usage,card,charges)
 if(!rows.length)missing.push('Select a run, canopy or fitting')
 const area=legs.reduce((a,b)=>a+b.sheet,0)+skins.reduce((a,b)=>a+b.r.gross,0)
 const mass=legs.reduce((a,b)=>a+b.mass,0)+skins.reduce((a,b)=>a+b.r.mass,0)
 return {legs,skins,rows,length,area,mass,subtotal,charges,reduction,reserve,tax,missing,total:missing.length?null:total}
}
function description(v:V,r:ReturnType<typeof job>,sku:string){
 const leg=r.legs.find(l=>sku===(l.p.pipe?'Pipe':'Duct sheet'))
 if(leg)return [leg.profile,leg.p.label,leg.span+' m less '+leg.take+' mm',leg.p.pipe?v.pipeMass+' kg/m':v.material+' '+v.gauge+' mm',v.waste+'% extra'].join(' · ')
 const skin=r.skins.find(s=>s.name===sku)
 if(skin)return [v.hoodMaterial,v.hoodGauge+' mm',skin.r.panels.length+' panels',v.hoodWaste+'% extra'].join(' · ')
 if(sku==='Round adapter')return r.legs.map(l=>l.p.label).join(' to ')
 return 'Net straight length'
}
export function jobReport(v:V):Report{
 const r=job(v)
 const warnings=r.missing.map(s=>'Estimate incomplete · '+s)
 const details=r.rows.map(p=>[p.sku,description(v,r,p.sku),p.net,p.bill??'',p.unit,p.price===null?'':p.price/100,p.cost===null?'Unpriced':p.cost/100])
 if(r.total!==null)details.push(
  ['Labour','','','','','',r.charges.labor/100],['Delivery','','','','','',r.charges.delivery/100],
  ['Discount','',v.discountPct,'','%','',-r.reduction/100],['Contingency','',v.reservePct,'','%','',r.reserve/100],
  ['Tax','',v.taxPct,'','%','',r.tax/100],['Total','','','','','',r.total/100])
 return {details:r,warnings,summary:[['Straight length',r.length.toFixed(3)+' m'],['Gross sheet',r.area.toFixed(3)+' m²'],
  ['Known mass',r.mass.toFixed(2)+' kg'],['Estimate',r.total===null?'Incomplete':'₹'+(r.total/100).toFixed(2)]],
  rows:[['Item','Detail','Quantity','Billable','Unit','INR/unit','Amount INR'],...details]}
}
