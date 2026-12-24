import {netQuantity} from '../../sdk/project-cost'
import {linkedEdits} from '../../sdk/linked'
import type {Observation} from '../../sdk/capture'
import type { Field,Changes,Definition } from '../../sdk/studio'
import {validateHeader,type RateHeader} from '../../sdk/rate-header'
import { estimate,type Rate,type Usage } from '../../sdk/estimate'
import { roomAreas,separation,overlaps,footprint,type Room } from '../../sdk/space'
import type { Box } from '../../sdk/dynamics'
export type Kind='Cabinet'|'Sofa'|'Table'|'Planter'|'Bench'|'Chair'|'Object'
const sources=['Design','Tape','Laser']
type Measurement={source:string;uncertainty:number;observations?:Record<string,Observation>}
const manual=():Measurement=>({source:'Design',uncertainty:0})
const massDefaults:Record<Kind,number>={Sofa:60,Cabinet:45,Planter:12,Bench:15,Chair:7,Object:15,Table:20}
function physical(kind:Kind,load=3){
 const mass=massDefaults[kind]
 return {mass,friction:.45,duration:.4,offsetX:0,offsetZ:0,forceHeight:50,insetMm:kind==='Cabinet'?64:0,pushForce:Math.round(mass*7),...(kind==='Cabinet'?{load}:{})}
}
export type Item=Measurement & {link?:string;definition?:{id:string;version:string};mass:number;friction:number;duration:number;offsetX:number;offsetZ:number;forceHeight:number;insetMm:number;pushForce:number;load?:number;existing:boolean;id:string;kind:Kind;rotation:number;x:number;z:number;width:number;height:number;depth:number;finish:string}
export const presets:Record<Kind,[number,number,number,string]>={
 Cabinet:[1.65,1.04,.52,'Walnut'],Sofa:[1, .84,2.5,'Linen'],Table:[1.32,.39,.78,'Oak'],Planter:[.48,1.62,.48,'Stone'],Bench:[1.2,.46,.49,'Oak'],
 Chair:[.5,.88,.55,'Walnut'],Object:[.65,.8,.65,'Stone']
}
const symbols=['▥','▰','▱','♧','⊓','⑁']
export const items:Definition[]=(Object.keys(presets) as Kind[]).filter(id=>id!=='Object').map((id,i)=>({
  id,name:id,version:'1.0.0',mode:'3d',category:id==='Planter'?'Decor':'Furniture',symbol:symbols[i],
  materials:[presets[id][3]],tags:[presets[id][3]],description:presets[id].slice(0,3).join(' × ')+' m · '+presets[id][3]
}))
export function make(kind:Kind,x:number,z:number,id=crypto.randomUUID() as string):Item {
  const [width,height,depth,finish]=presets[kind]
  return {...manual(),...physical(kind),existing:false,id,kind,rotation:0,x,z,width,height,depth,finish}
}
export const rates={
 'Ply 18 mm':800,Walnut:1450,Oak:960,Stone:1250,Linen:720,Sage:850,Leather:1950,
 'Edge tape':45,Hinge:100,Pull:190,Slides:780,'Hardwood floor':1250,'Wall paint':98,
 'Door set':12500,'Window set':18000,'Plant':1700,'Rug':620,'Foam 100 mm':1250
}
export type SKU=keyof typeof rates
const roomDefaults=()=>({...manual(),referenceMm:1000,openings:true,openingType:'Both',hinge:'Left',shape:'Rectangle',cutWidth:1.2,cutDepth:1,buyFloor:true,buyPaint:true,buyOpenings:true,decor:true,wallTone:'',floorTone:'',useColours:false,doorWidth:.92,doorHeight:2.18,doorRight:.36,
  windowBack:1.196,windowWidth:2.36,windowHeight:2,sill:.47})
const budgetDefaults=()=>({installation:0,discount:0,contingency:0,pricing:{supplier:'Unspecified',source:'Local illustrative rates',adjusted:false} as RateHeader})
export type Design=ReturnType<typeof budgetDefaults> & {version:2;snapAngle:string;id:string;room:Room & ReturnType<typeof roomDefaults>;parts:Item[];prices:Record<SKU,number>;budget:number;waste:number;labor:number;tax:number;delivery:number;sheet:boolean;date:string}
const defaultRoom=()=>({...roomDefaults(),width:5.6,depth:4.4,height:2.85})
export function sample():Design{
 return {...budgetDefaults(),version:2,snapAngle:'15°',id:crypto.randomUUID(),room:defaultRoom(),
 parts:[make('Cabinet',2.65,.34,'sideboard'),make('Sofa',.61,2.66,'lounge'),make('Table',2.25,2.7,'coffee'),make('Planter',.58,.61,'olive')],
 prices:{...rates},budget:150000,waste:10,labor:8500,tax:0,delivery:2000,sheet:false,date:'2026-12-23'}
}
// Rendering needs the panel geometry, without assembling a physics study.
export function cabinetPanel(p:Item,slide=false):Box{
 const depth=slide?p.depth-.05:.02
 return {size:[p.width*(slide?.53:.46)-.008,slide?.19:p.height-.16,depth],
  center:[p.x+(slide?.23:-.27)*p.width,slide?p.height-.135:p.height/2+.05,p.z+p.depth/2-(slide?depth/2-.01:0)]}
}
export function box(i:Item):Box{return {yaw:i.rotation*Math.PI/180,center:[i.x,i.height/2,i.z],size:[i.width,i.height,i.depth]}}
export function emptyRoom(d:Design){
 d.parts=[]
 d.room={...defaultRoom(),decor:false}
}
export const door=({room:r}:Design)=>({width:r.doorWidth,height:r.doorHeight,x:r.width-r.doorRight-r.doorWidth/2})
export const windowOpening=({room:r}:Design)=>({width:r.windowWidth,height:r.windowHeight,z:r.windowBack+r.windowWidth/2,sill:r.sill})
export const hasDoor=({room:r}:Design)=>r.openings&&r.openingType!=='Window only'
export const hasWindow=({room:r}:Design)=>r.openings&&r.openingType!=='Door only'
export function recess({room:r}:Design):Box|undefined{
 if(r.shape!=='L-shaped')return
 return {center:[r.width-r.cutWidth/2,r.height/2,r.depth-r.cutDepth/2],size:[r.cutWidth,r.height,r.cutDepth]}
}
export function quantities(d:Design){
 const a=roomAreas(d.room,[...(hasDoor(d)?[door(d)]:[]),...(hasWindow(d)?[windowOpening(d)]:[])])
 // Cutting a rectangular corner removes and adds equal lengths of wall.
 if(recess(d))a.floor-=d.room.cutWidth*d.room.cutDepth
 return a
}
export function distances(d:Design,p:Item){
 const b=footprint(box(p))
 return {Left:p.x-b.x,Back:p.z-b.z,Right:d.room.width-p.x-b.x,Front:d.room.depth-p.z-b.z}
}
export function doorway(d:Design):Box{
 const gate=door(d)
 return {center:[gate.x,gate.height/2,.0275],size:[gate.width,gate.height,.055]}
}
export function clearance(d:Design,p:Item){
 const subject=box(p),gaps=distances(d,p)
 let label='',gap=Infinity
 function check(name:string,v:number){if(v<gap){label=name;gap=v}}
 for(const [side,v] of Object.entries(gaps))check(side+' wall',v)
 const cut=recess(d)
 if(cut)check('Recess',separation(subject,cut))
 if(hasDoor(d))check('Doorway',separation(subject,doorway(d)))
 d.parts.forEach((other,i)=>{
   if(other.id!==p.id)check(other.kind+' '+(i+1),separation(subject,box(other)))
 })
 return {label,gap}
}
export function clear(d:Design,p:Item){return clearance(d,p).gap}
function num(id:string,label:string,unit:string,min:number,max:number,path:string[],step=.01):Field{
 return {id,target:id.split('.')[0],label,type:'number',unit,min,max,step,path:['Interior',...path]}
}
export const shared=['width','height','depth','finish'] as const
export function fields(d:Design):Field[]{
 const fs:Field[]=[{id:'snapAngle',target:'room',label:'Rotation snap',unit:'°',type:'choice',
   choices:['Free','15°','45°','90°'],path:['Interior','Room']},num('room.width','Width','m',2,10,['Room']),num('room.depth','Depth','m',2,9,['Room']),
  num('room.height','Height','m',2.1,5,['Room'])]
 function measured(target:string,path:string[]){
   fs.push({id:target+'.source',label:'Dimensions from',target,type:'choice',unit:'',path:['Interior',...path],choices:sources},
     num(target+'.uncertainty','Uncertainty','mm',0,500,path,1))
 }
 measured('room',['Room','Measurement'])
 fs.push(num('room.referenceMm','Reference length','mm',50,10000,['Room','Camera ruler'],1))
 fs.push({id:'room.useColours',target:'room',type:'boolean',unit:'',label:'Use scanned colours',path:['Interior','Room']})
 fs.push({id:'room.openings',target:'room',type:'boolean',unit:'',label:'Openings',path:['Interior','Room']})
 fs.push({id:'room.decor',target:'room',type:'boolean',unit:'',label:'Rug and staging',path:['Interior','Room']})
 const choice=(id:string,label:string,choices:string[]):Field=>({id:'room.'+id,target:'room',type:'choice',unit:'',label,choices,path:['Interior','Room']})
 fs.push(choice('openingType','Opening type',['Both','Door only','Window only']),choice('hinge','Door hinge',['Left','Right']),
  choice('shape','Floor plan',['Rectangle','L-shaped']),num('room.cutWidth','Recess width','m',.25,9.5,['Room','Recess']),
  num('room.cutDepth','Recess depth','m',.25,8.5,['Room','Recess']))
 for(const [id,label] of [['buyFloor','Buy flooring'],['buyPaint','Paint walls'],['buyOpenings','Buy door / window']]){
  fs.push({id:'room.'+id,label,target:'room',type:'boolean',unit:'',path:['Interior','Budget']})
 }
 const gate=['Room','Door'],win=['Room','Window']
 fs.push(num('room.doorWidth','Door width','m',.6,1.5,gate),num('room.doorHeight','Door height','m',1.8,3,gate),
   num('room.doorRight','Right jamb gap','m',.1,9,gate),num('room.windowWidth','Window width','m',.5,8,win),
   num('room.windowHeight','Window height','m',.4,4,win),num('room.windowBack','Back corner gap','m',.25,8,win,.001),
   num('room.sill','Sill height','m',.1,3,win))
 for(const [n,p] of d.parts.entries()){
  const start=fs.length,path=[p.kind+' '+(n+1)]
  if(p.kind!=='Object')fs.push({id:p.id+'.existing',target:p.id,type:'boolean',unit:'',label:'Existing · exclude cost',path:['Interior',...path]})
  measured(p.id,path)
  const simulation=['Simulation',...path]
  fs.push(num(p.id+'.mass','Mass','kg',p.kind==='Cabinet'?5:2,500,simulation,.1),
    num(p.id+'.pushForce','Push force','N',0,1500,simulation,1),
    num(p.id+'.duration','Push duration','s',.05,1.5,simulation,.05),
    num(p.id+'.friction','Friction coefficient','',0,1.5,simulation,.01),
    num(p.id+'.offsetX','Static mass offset X','mm',-2000,2000,simulation,1),
    num(p.id+'.offsetZ','Static mass offset Z','mm',-2000,2000,simulation,1),
    num(p.id+'.forceHeight','Static push height','%',0,100,simulation,1),
    num(p.id+'.insetMm','Support inset','mm',0,140,simulation,1))
  if(p.kind==='Cabinet')fs.push(num(p.id+'.load','Drawer payload','kg',0,35,simulation,.5))
  fs.push(num(p.id+'.rotation','Rotation','°',0,360,path,.1))
  for(const [key,title,min,max] of [['width','Width',.42,3.5],['depth','Depth',.38,4],['height','Height',.28,2.4],['x','From left',0,10],['z','From back',0,9]] as const){
    const limits=p.kind==='Cabinet'?{width:[.85,2.6],height:[.74,2.1],depth:[.38,.85]}:
     p.kind==='Sofa'?{width:[.79,1.45],height:[.68,1.2],depth:[1.6,3.8]}:
     p.kind==='Chair'?{width:[.32,1.1],depth:[.32,1.1],height:[.65,1.4]}:
     p.kind==='Object'?{width:[.3,4],depth:[.3,4],height:[.28,2.4]}:
     p.kind==='Planter'?{width:[.32,.8],depth:[.32,.8],height:[.9,2.4]}:{height:[.3,.8]}
    const range=(limits as Record<string,number[]>)[key]
    const coordinate=key==='x'||key==='z'
    fs.push({...num(p.id+'.'+key,title,'m',range?.[0]??min,range?.[1]??max,path),
      group:{kind:'vector',id:p.id+(coordinate?'.position':'.dimensions'),component:key}})
  }
  fs.push({id:p.id+'.finish',target:p.id,label:'Finish',unit:'',path:['Interior',...path],type:'choice',
    choices:p.kind==='Sofa'?['Linen','Sage','Leather']:['Walnut','Oak','Stone','Sage']})
  if(p.link)for(const f of fs.slice(start)){
   const key=f.id.slice(p.id.length+1)
   if(shared.some(k=>k===key))f.link=p.link+'.'+key
  }
 }
 const path=['Budget']
 fs.push(num('budget','Target','₹',0,1e7,path,1000),num('waste','Panel waste','%',0,60,path,1),
  num('labor','Labor','₹',0,1e6,path,100),num('delivery','Delivery','₹',0,1e6,path,100),num('installation','Installation','₹',0,1e6,path,100),
  num('discount','Discount','%',0,100,path,.01),num('contingency','Contingency','%',0,100,path,.01),num('tax','Tax','%',0,100,path,.01),
  {id:'sheet',label:'Buy whole sheets (2.44 × 1.22 m)',type:'boolean',unit:'',target:'budget',path:['Interior','Budget']})
 for(const sku of Object.keys(rates))fs.push(num('prices.'+sku,sku,'₹/'+unit(sku),0,1e6,['Rates'],.01))
 return fs
}
function owner(d:Design,key:string){
 const [id,k]=key.split('.')
 const obj=!k?d:id==='room'?d.room:id==='prices'?d.prices:d.parts.find(p=>p.id===id)
 if(!obj||!Object.hasOwn(obj,k??id))throw Error('Missing parameter')
 return {obj:obj as unknown as Changes,key:k??id}
}
export function read(d:Design,id:string){const a=owner(d,id);return a.obj[a.key]}
export const measurable=(f:Field)=>f.unit==='m'&&!/\.(x|z)$/.test(f.id)
export function change(d:Design,v:Changes,capture?:{id:string;reading:Observation}){
 if(d.parts.some(p=>p.link))v=linkedEdits(fields(d),v)
 for(const [id,val] of Object.entries(v)){
   const a=owner(d,id),subject=a.obj as unknown as Measurement
   if(subject.observations&&a.obj[a.key]!==val){
     delete subject.observations[a.key]
     if(!Object.keys(subject.observations).length)delete subject.observations
   }
   if(id.startsWith('prices.')&&a.obj[a.key]!==val)d.pricing.adjusted=true
   a.obj[a.key]=val
 }
 if(capture){
   const {id,reading}=capture
   const {obj,key}=owner(d,id),subject=obj as unknown as Measurement
   if(reading.source==='Depth scan'||v[id]!==reading.metres||
     (reading.source==='Tracked AR'?reading.referenceM!==0:v['room.referenceMm']!==Math.round(reading.referenceM*1000))||
     !fields(d).some(f=>f.id===id&&measurable(f)))throw Error('Invalid measurement target')
   subject.observations={...subject.observations,[key]:{...reading}}
 }
}
export function fits(d:Design,p:Item){
 if(p.height>d.room.height||Object.values(distances(d,p)).some(v=>v< -1e-7))return false
 const candidate=box(p)
 const cut=recess(d)
 return (!cut||!overlaps(candidate,cut))&&(!hasDoor(d)||!overlaps(candidate,doorway(d)))&&!d.parts.some(i=>i.id!==p.id&&overlaps(candidate,box(i)))
}
export const validPresetVersion=(v:unknown):v is string=>typeof v==='string'&&/^1\.0\.(0|[1-9]\d{0,5})$/.test(v)
export function validate(d:Design){
 validateHeader(d.pricing,d.date)
 for(const n of [d.discount,d.contingency,d.tax]){
  if(Math.abs(n*100-Math.round(n*100))>1e-7)throw Error('Use at most two decimals for percentages')
 }
 if(d.version!==2||typeof d.id!=='string'||!/^[0-9a-f-]{36}$/.test(d.id)||!Array.isArray(d.parts)||d.parts.length>32||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||
  new Set(d.parts.map(i=>i.id)).size!==d.parts.length)throw Error('Invalid interior project')
 for(const p of d.parts)if((p.kind==='Object'&&p.existing!==true)||(p.kind!=='Cabinet'&&p.load!==undefined)||typeof p.kind!=='string'||!Object.hasOwn(presets,p.kind)||typeof p.id!=='string'||!/^([a-z0-9-]{3,48})$/.test(p.id)||
    ['room','prices','budget','tax','labor','waste','sheet','delivery','installation','discount','contingency','pricing','load','snapAngle'].includes(p.id))throw Error('Unknown definition')
 for(const p of d.parts)if(p.definition!==undefined&&(!p.definition||typeof p.definition.id!=='string'||
   !/^[a-f0-9-]{36}$/.test(p.definition.id)||!validPresetVersion(p.definition.version)))throw Error('Invalid component origin')
 for(const part of d.parts)if(part.link!==undefined){
   const group=d.parts.filter(p=>p.link===part.link)
   if(typeof part.link!=='string'||!/^[a-f0-9-]{36}$/.test(part.link)||part.kind==='Object'||group.length<2||
     group.some(p=>p.kind!==part.kind||p.definition?.id!==part.definition?.id||p.definition?.version!==part.definition?.version||shared.some(k=>part[k]!==p[k])))
     throw Error('Invalid linked components')
 }
 const schema=fields(d)
 for(const subject of [d.room,...d.parts]){
   const records=subject.observations
   if(records===undefined)continue
   if(!records||typeof records!=='object'||Array.isArray(records))throw Error('Invalid observations')
   for(const [key,o] of Object.entries(records)){
     const id=(subject===d.room?'room':(subject as Item).id)+'.'+key
     if(!schema.some(f=>f.id===id&&measurable(f))||!o||Object.keys(o).length!==6||
        (o.source!=='Camera'&&o.source!=='Photo'&&o.source!=='Depth scan'&&o.source!=='Tracked AR')||!Number.isSafeInteger(o.at)||o.at<=0||o.at>8640000000000000||
        ((o.source==='Depth scan'||o.source==='Tracked AR')?o.referenceM!==0:!Number.isFinite(o.referenceM)||o.referenceM<.05||o.referenceM>10)||
        o.metres!==read(d,id)||o.quality!=='approximate'||o.uncertaintyM!==null)throw Error('Invalid camera reading')
   }
 }
 for(const f of schema){
  const v=read(d,f.id)
  if(f.type==='number'?typeof v!=='number'||!Number.isFinite(v)||v<f.min!||v>f.max!:f.type==='boolean'?typeof v!=='boolean':!f.choices!.includes(String(v))||typeof v!=='string')
    throw Error('Invalid '+f.label)
 }
 const r=d.room
 if(!Number.isInteger(r.referenceMm))throw Error('Use whole millimetres for the reference length.')
 for(const color of [r.wallTone,r.floorTone])if(typeof color!=='string'||(color!==''&&!/^#[0-9a-f]{6}$/.test(color)))throw Error('Invalid surface colour')
 if(r.shape==='L-shaped'&&(r.width-r.cutWidth<.5||r.depth-r.cutDepth<.5))
  throw Error('Leave at least 0.5 m of floor on both sides of the recess.')
 for(const p of d.parts)if(Math.abs(p.offsetX)>p.width*500||Math.abs(p.offsetZ)>p.depth*500)
  throw Error('Static mass offset must be inside the component.')
 if(hasDoor(d)&&(r.doorWidth+r.doorRight>r.width-.1+1e-8||r.doorHeight>r.height-.08+1e-8))
   throw Error('Door must leave 100 mm at each side and 80 mm above.')
 if(hasWindow(d)&&(r.windowBack+r.windowWidth>r.depth-.25+1e-8||r.sill+r.windowHeight>r.height-.025+1e-8))
   throw Error('Window must leave 250 mm at both sides and 25 mm above.')
 for(const p of d.parts)if(!fits(d,p))
   throw Error(p.kind+' overlaps another object, the doorway or a wall.')
}
export function serialize(d:Design){
 const text=JSON.stringify({...d,version:3,application:'kerfmesh.interior'})
 if(new TextEncoder().encode(text).length>200000)throw Error('Project exceeds 200 KB')
 return text
}
export function decode(text:string):Design{
 if(text.length>200000)throw Error('Project exceeds 200 KB')
 const d=JSON.parse(text)
 if(d?.version===3){
   if(d.application!=='kerfmesh.interior'||!d.room||!['shape','openingType','hinge','cutWidth','cutDepth','buyFloor','buyPaint','buyOpenings'].every(k=>Object.hasOwn(d.room,k))||
      !Array.isArray(d.parts)||!d.parts.every((p:Item)=>p&&['friction','duration','offsetX','offsetZ'].every(k=>Object.hasOwn(p,k))))throw Error('Incomplete interior project')
   d.version=2
 }
 if(d?.application!==undefined){
   if(d.application!=='kerfmesh.interior')throw Error('Unexpected project application')
   delete d.application
 }
 if(d?.version===1&&Array.isArray(d.parts)){
   d.version=2;d.snapAngle='15°'
   for(const p of d.parts)p.rotation=0
 }
 if(d?.version===2&&d.room&&Array.isArray(d.parts)){
   for(const [key,value] of Object.entries(budgetDefaults()))if(!Object.hasOwn(d,key))d[key]=value
   d.room={...roomDefaults(),...d.room}
   // Earlier files kept one payload for every cabinet.
   if(d.load!==undefined&&(!Number.isFinite(d.load)||d.load<0||d.load>35))throw Error('Invalid drawer payload')
   d.parts=d.parts.map((p:Item)=>Object.assign(manual(),physical(p.kind,d.load),{existing:false},p))
   delete d.load
 }
 validate(d)
 return d
}
export function unit(sku:string):Rate["unit"]{return ['Hinge','Pull','Slides','Door set','Window set','Plant'].includes(sku)?'each':sku==='Edge tape'?'m':'m²'}
export function takeoff(d:Design){
 const list:Usage[]=[]
 function add(part:string,sku:SKU,q:number){list.push({part,sku,unit:unit(sku),quantity:q})}
 const area=quantities(d)
 if(d.room.buyFloor)add('Room','Hardwood floor',area.floor)
 if(d.room.buyPaint)add('Room','Wall paint',area.wall)
 if(d.room.buyOpenings&&hasDoor(d))add('Room','Door set',1)
 if(d.room.buyOpenings&&hasWindow(d))add('Room','Window set',1)
 if(d.room.decor&&!recess(d))add('Room','Rug',3.3*2.5)
 for(const p of d.parts){
  if(p.existing)continue
  const {width:w,height:h,depth:b,id}=p
  const face=p.finish as SKU
  if(p.kind==='Cabinet'){
    const wall=h-.12,front=w*wall,drawer=w*.53,t=netQuantity(18,'mm','m')
    const panels=2*w*b+3*(wall-2*t)*b+2*front+(w-3*t)*b+drawer*(b-.06)+.24*(drawer+b-.06)
    add(id,'Ply 18 mm',panels);add(id,face,front+2*wall*b+w*b)
    add(id,'Edge tape',4*w+5*wall+2*drawer);add(id,'Hinge',wall>1.4?3:2);add(id,'Pull',2);add(id,'Slides',1)
  }else if(p.kind==='Sofa'){
    add(id,face,2*w*b+2*h*(b+2*w));add(id,'Foam 100 mm',2*w*b+h*b);add(id,'Ply 18 mm',w*b+h*b)
  }else if(p.kind==='Chair'){
    const area=w*b+w*h*.45+.04*(2*h+2*b)
    add(id,'Ply 18 mm',area);add(id,face,2*area)
  }else if(p.kind==='Planter'){add(id,'Plant',1);add(id,face,Math.PI*(w+b)/2*h*.27)}
  else {add(id,'Ply 18 mm',2*w*b+2*h*b);add(id,face,2*w*b+4*h*b)}
 }
 return list
}
export function quote(d:Design){
 const list=takeoff(d)
 const table:Record<string,Rate>={}
 for(const k of Object.keys(rates) as SKU[]){
   const ply=k==='Ply 18 mm'
   if(d.prices[k]!==undefined)table[k]={unit:unit(k),paise:Math.round(d.prices[k]*100),waste:ply?d.waste:0,pack:ply&&d.sheet?2.44*1.22:undefined}
 }
 return estimate(list,{version:1,currency:'INR',date:d.date,source:d.pricing.source,rates:table},
  {installation:Math.round(d.installation*100),discount:d.discount,contingency:d.contingency,labor:Math.round(d.labor*100),delivery:Math.round(d.delivery*100),tax:d.tax,target:Math.round(d.budget*100)})
}
