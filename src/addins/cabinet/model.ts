import {shelfCases} from './compare'
import {section,type StudyDoc,type Report,type StudySpec} from '../../sdk/studies'
import {estimate,type Usage,type Rate} from '../../sdk/estimate'
import {planPanels} from '../../sdk/panel-planner'
import {type Panel} from '../../sdk/panels'
import {beamReport} from '../../sdk/beam-report'
import manifest from './manifest'
const defaults={width:1000,height:900,depth:500,t:18,shelves:2,divisions:1,gap:2,doors:'Pair',finish:'Oak',
 stockW:2440,stockH:1220,kerf:3,grain:'Free',margin:5,load:10,density:600,modulus:6,
 sheetPrice:2450,edgePrice:35,hingePrice:120,pullPrice:160,pinPrice:8,labor:1500,roomGap:700}
type V=typeof defaults
const sections=[
 section('Case',['width','Width','mm',850,2600,1],['height','Height','mm',740,2100,1],['depth','Depth','mm',380,850,1],
  ['t','Thickness','mm',12,30,1],['divisions','Bays','',1,4,1],['shelves','Shelves per bay','',0,6,1],
  ['doors','Fronts',['Pair','Open']],['gap','Reveal','mm',1,8],['finish','Finish',['Oak','Walnut','Sage','Stone']],['roomGap','Space in front','mm',0,3000]),
 section('Stock',['stockW','Length','mm',500,4000,1],['stockH','Width','mm',500,2500,1],['margin','Trim per edge','mm',0,40],
  ['kerf','Kerf','mm',0,10],['grain','Rotation',['Free','Locked']]),
 section('Shelf',['load','Centre load','kg',0,75],['density','Density','kg/m³',300,950],['modulus','Modulus','GPa',.5,30]),
 section('Rates',['sheetPrice','Sheet','₹',0,50000],['edgePrice','Edge tape','₹/m',0,1500],['hingePrice','Hinge','₹',0,5000],
  ['pullPrice','Handle','₹',0,5000],['pinPrice','Pin','₹',0,1000],['labor','Labour','₹',0,50000])]
function panelList(v:V){
 const {t,width:w,height:h,depth:d,divisions:n,shelves,doors,gap}=v
 const pair=doors==='Pair',insideD=d-t-(pair?t:0),bay=(w-(n+1)*t)/n
 const clear=(h-(shelves+2)*t)/(shelves+1)
 const leaf=(w-3*gap)/2,leafH=h-2*gap
 const parts:(Panel&{edgeMm:number})[]=[]
 function add(name:string,widthMm:number,heightMm:number,count:number,edgeMm:number){
  for(let i=1;i<=count;i++)parts.push({id:name+' '+i,widthMm,heightMm,edgeMm})
 }
 // First dimension follows nominal grain. Full back, sides outside decks.
 add('Side',h,insideD,2,h)
 add('Deck',w-2*t,insideD,2,w-2*t)
 add('Back',h,w,1,0)
 add('Divider',h-2*t,insideD,n-1,h-2*t)
 add('Shelf',bay-2,insideD-10,n*shelves,bay-2)
 if(pair)add('Door',leafH,leaf,2,2*(leaf+leafH))
 const pins=Array.from({length:shelves},(_,i)=>t+clear*(i+1)+t*i)
 const hingeCount=pair?(h>1600?4:h>1000?3:2):0
 const hinges=Array.from({length:hingeCount},(_,i)=>100+(leafH-200)*i/(hingeCount-1))
 return {parts,insideD,bay,clear,pins,hinges,leaf,leafH,pair}
}
function purchases(v:V,sheets:number,edgeM:number,hinges:number,pins:number,handles=hinges?2:0){
 const lines:[string,number,number][]=[['Sheet',sheets,v.sheetPrice],['Edge tape',edgeM,v.edgePrice],['Hinge',hinges,v.hingePrice],
  ['Handle',handles,v.pullPrice],['Shelf pin',pins,v.pinPrice]]
 const usage:Usage[]=[],rates:Record<string,Rate>={}
 for(const [sku,quantity,price] of lines){
  if(!quantity)continue
  const unit=sku==='Edge tape'?'m':'each'
  usage.push({part:'Cabinet',sku,quantity,unit})
  rates[sku]={unit,paise:Math.round(price*100),waste:0}
 }
 const {rows,total}=estimate(usage,{version:1,date:'2026-12-24',source:'Local example rates',currency:'INR',rates},
  {labor:Math.round(v.labor*100),delivery:0,tax:0,target:0})
 return {rows,total}
}
function deflection(v:V,bay:number,depth:number){
 const spanM=(bay-2)/1000,t=v.t/1000,b=(depth-10)/1000
 return beamReport({revision:1,member:{id:'shelf',spanM,depthM:t,breadthM:b,selfWeight:true,uniformNpm:0,
  points:[{atM:spanM/2,downN:v.load*9.80665}],card:{schema:1,revision:'example-1',basis:'user',
   name:'Local board assumption',source:'User inputs or example only',density:{value:v.density,unit:'kg/m³'},modulus:{value:v.modulus,unit:'GPa'}}}})
}
export function build(d:StudyDoc){
 const v=d.values as V
 const panels=panelList(v)
 const nesting=planPanels(panels.parts,{widthMm:v.stockW-v.margin*2,heightMm:v.stockH-v.margin*2,kerfMm:v.kerf},v.grain==='Locked')
 const area=panels.parts.reduce((a,p)=>a+p.widthMm*p.heightMm,0)/1e6
 const edgeM=panels.parts.reduce((a,p)=>a+p.edgeMm,0)/1000
 const massKg=area*v.density*v.t/1000
 const cost=nesting.oversize.length?undefined:purchases(v,nesting.sheets,edgeM,panels.hinges.length*2,panels.pins.length*v.divisions*4)
 const shelf=v.shelves?deflection(v,panels.bay,panels.insideD):undefined
 const waste=nesting.sheets*v.stockW*v.stockH/1e6-nesting.areaMm2/1e6
 const trim=waste-nesting.wasteMm2/1e6
 const savingPaise=cost?(nesting.baselineSheets-nesting.sheets)*Math.round(v.sheetPrice*100):null
 const cases=shelf?.analysis?shelfCases(shelf.analysis.input,v.load):undefined
 return {cases,v,panels,nesting,area,edgeM,massKg,cost,shelf,waste,trim,savingPaise,source:'Illustrative board and rates. No hardware mass, fixings, service clearances or load rating.'}
}
function calculate(d:StudyDoc):Report{
 const r=build(d),warnings:string[]=[]
 if(!r.cost)warnings.push('Larger stock needed for '+r.nesting.oversize.map(p=>p.id).join(', ')+'. Cost withheld.')
 if(r.panels.pair&&r.panels.leaf>r.v.roomGap)warnings.push('Front space is less than the swing radius.')
 if(r.panels.clear<100)warnings.push('Less than 100 mm clear between shelves.')
 const rows=r.panels.parts.map(p=>{
  const cut=r.nesting.cuts.find(c=>c.id===p.id)
  return [p.id,p.widthMm,p.heightMm,p.edgeMm,cut?.sheet??'Oversize',cut?cut.x+r.v.margin:'',cut?cut.y+r.v.margin:'',cut?.turned?'90°':'']
 })
 return {details:r,summary:[['Panels',String(rows.length)],['Sheets',r.cost?String(r.nesting.sheets):'Incomplete'],
  ['Board mass',r.massKg.toFixed(1)+' kg'],['Edge tape',r.edgeM.toFixed(2)+' m'],['Estimate',r.cost?'₹'+(r.cost.total!/100).toFixed(0):'Unavailable']],
  warnings,rows:[['Part','Length mm','Width mm','Edge mm','Sheet','X mm','Y mm','Turn'],...rows]}
}
export function library(d:StudyDoc){
 const {v,massKg}=build(d)
 if(massKg<5||massKg>500)throw Error('Board mass exceeds the Interior component range.')
 const recipe={kind:'Cabinet',width:v.width/1000,height:v.height/1000,depth:v.depth/1000,finish:v.finish,mass:massKg,load:0,pushForce:Math.min(1500,massKg*7)}
 return JSON.stringify({format:'KerfMesh components',version:1,items:[{id:crypto.randomUUID(),version:'1.0.0',recipe}]})
}
export const spec:StudySpec={manifest,sections,defaults,calculate,presets:{
 'Base unit':{width:1000,depth:500,height:900,divisions:1,shelves:2,doors:'Pair'},
 'Tall pantry':{width:900,depth:600,height:2050,divisions:2,shelves:4,doors:'Pair'},
 'Open shelves':{width:1400,depth:420,height:1350,divisions:2,shelves:3,doors:'Open'}}}

// A kitchen wall uses the saved case alongside one pantry and a wall unit.
// Always include separate nesting as a candidate to avoid buying extra sheets.
export function kitchen(doc:StudyDoc){
 const v=doc.values as V
 const stock={widthMm:v.stockW-v.margin*2,heightMm:v.stockH-v.margin*2,kerfMm:v.kerf}
 const locked=v.grain==='Locked'
 const units=[{...v,name:'Case'},
  {...v,name:'Pantry',width:900,height:2050,depth:600,shelves:4,divisions:1,doors:'Pair'},
  {...v,name:'Wall',width:900,height:740,depth:380,shelves:2,divisions:1,doors:'Pair'}]
 let separate=0,hinges=0,pins=0,handles=0
 const split=units.map(u=>{
  const p=panelList(u),parts=p.parts.map(a=>({...a,id:u.name+' '+a.id}))
  const plan=planPanels(parts,stock,locked)
  const offset=separate
  separate+=plan.sheets
  hinges+=2*p.hinges.length
  pins+=p.pins.length*u.divisions*4
  handles+=p.pair?2:0
  return {parts,cuts:plan.cuts.map(c=>({...c,sheet:c.sheet+offset}))}
 })
 const parts=split.flatMap(s=>s.parts)
 const batch=planPanels(parts,stock,locked)
 const cuts=batch.sheets<=separate?batch.cuts:split.flatMap(s=>s.cuts)
 const sheets=Math.min(batch.sheets,separate)
 const edgeM=parts.reduce((n,p)=>n+p.edgeMm,0)/1000
 const cost=batch.oversize.length?null:purchases({...v,labor:v.labor*3},sheets,edgeM,hinges,pins,handles)
 const rows=cuts.map(c=>[c.id,c.sheet,c.x+v.margin,c.y+v.margin,c.widthMm,c.heightMm,c.turned?90:0,
  parts.find(p=>p.id===c.id)!.edgeMm])
 return {units,separate,sheets,cuts,cost,oversize:batch.oversize,rows:[
  ['Panel','Sheet','X mm','Y mm','Placed X size mm','Placed Y size mm','Turn deg','Edge mm'],...rows]}
}
