import {estimate} from '../../sdk/estimate'
import {section,type Report} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'

export const hoodDefaults={
 hoodStyle:'Wall',hoodLength:2700,hoodRise:400,hoodDepth:1200,hoodSizing:'Automatic',hoodTop:2100,hoodTopDepth:800,
 holeMode:'Automatic',holeWidth:400,holeDepth:300,holeDia:250,holeOffset:0,holeFront:0,
 hoodMaterial:'Steel',hoodGauge:.8,hoodDensity:7850,hoodBasis:'Per m²',hoodRate:800,hoodKg:110,hoodWaste:0
}
export type Hood=typeof hoodDefaults
const sizes=section('Hood',['hoodLength','Rim length','mm',300,12000],['hoodRise','Vertical height','mm',50,3000],
 ['hoodStyle','Shape',['Wall','Island','Box']])
const geometry=section('Shape',['hoodDepth','Rim depth','mm',200,5000],
 ['hoodSizing','Top size',['Automatic','Custom']],['hoodTop','Top length','mm',50,12000],['hoodTopDepth','Top depth','mm',50,5000])
const aperture=section('Outlet',['holeMode','Opening',['Automatic','Rectangle','Round','None']],
 ['holeWidth','Length','mm',10,6000],['holeDepth','Depth','mm',10,4000],['holeDia','Diameter','mm',10,4000],
 ['holeOffset','Right of centre','mm',-6000,6000],['holeFront','Towards front','mm',-2500,2500])
const stock=section('Sheet',['hoodGauge','Thickness','mm',.3,5],['hoodDensity','Density','kg/m³',100,25000],
 ['hoodBasis','Sheet rate',['Per m²','Per kg']],['hoodRate','Rate','₹/m²',0,100000],['hoodKg','Rate','₹/kg',0,5000],
 ['hoodWaste','Extra stock','%',0,100])
stock.fields.unshift({id:'hoodMaterial',label:'Material',type:'text',path:['Sheet'],target:'study',unit:''})
export const stockIds=new Set(stock.fields.map(f=>f.id))
export const hoodSections=[sizes,geometry,aperture,stock]
export const hoodKeys=new Set(Object.keys(hoodDefaults))
function shapeVisible(id:string,v:Changes){
 if(id==='hoodSizing')return v.hoodStyle!=='Box'
 if(id==='hoodTop'||id==='hoodTopDepth')return v.hoodStyle!=='Box'&&v.hoodSizing==='Custom'
 return true
}
export function hoodVisible(id:string,v:Changes){
 if(id==='holeDia')return v.holeMode==='Round'
 if(id==='holeDepth'||id==='holeWidth')return v.holeMode==='Rectangle'
 if(id==='holeOffset'||id==='holeFront')return ['Rectangle','Round'].includes(String(v.holeMode))
 if(['hoodRate','hoodKg'].includes(id))return id===(v.hoodBasis==='Per kg'?'hoodKg':'hoodRate')
 return shapeVisible(id,v)
}
// Local millimetres. A trapezoid's developed height is perpendicular to its two parallel edges.
export function panel(name:string,base:number,top:number,rise:number,inset:number,left:number){
 const height=Math.hypot(rise,inset),right=base-top-left
 const gross=(base+top)*height/2e6
 return {name,base,top,height,left,right,edgeA:Math.hypot(left,height),edgeB:Math.hypot(right,height),
  gross,net:gross,opening:0}
}
function cap(v:Hood){
 const l=v.hoodLength,d=v.hoodDepth
 if(v.hoodStyle==='Box')return {top:l,depth:d}
 if(v.hoodSizing==='Custom'){
  if(v.hoodTop>l||v.hoodTopDepth>d)throw Error('The top must fit inside the lower rim. Reduce the top size or select Automatic.')
  return {top:v.hoodTop,depth:v.hoodTopDepth}
 }
 return {top:l-2*Math.min(300,Math.floor(l/6)),depth:d-Math.min(400,Math.floor(d/3))}
}
export type Cutout={type:'Round'|'Rectangle';x:number;y:number;w:number;d:number;area:number}
function apertureSize(v:Hood,l:number,d:number){
 if(v.holeMode==='Automatic')return [Math.min(400,Math.floor(l/2)),Math.min(300,Math.floor(d/2))]
 return v.holeMode==='Round'?[v.holeDia,v.holeDia]:[v.holeWidth,v.holeDepth]
}
function opening(v:Hood,l:number,d:number):Cutout|undefined{
 if(v.holeMode==='None')return
 const round=v.holeMode==='Round',auto=v.holeMode==='Automatic'
 const [w,h]=apertureSize(v,l,d)
 const x=(l-w)/2+(auto?0:v.holeOffset)
 const y=(d-h)/2+(auto?(v.hoodStyle==='Wall'?Math.min(50,d/16):0):v.holeFront)
 if(Math.min(x,y,l-x-w,d-y-h)<=0)throw Error('Keep the outlet strictly inside the top. Check size and signed offsets.')
 return {type:round?'Round':'Rectangle',x,y,w,d:h,area:(round?Math.PI*w*w/4:w*h)/1e6}
}
export function canopy(v:Hood){
 const {top,depth}=cap(v)
 const l=v.hoodLength,d=v.hoodDepth,h=v.hoodRise
 const side=(l-top)/2,back=v.hoodStyle==='Wall'?0:(d-depth)/2,front=d-depth-back
 const cut=opening(v,top,depth)
 const roof=panel('Top',top,top,depth,0,0)
 roof.opening=cut?.area??0
 roof.net-=roof.opening
 const panels=[
  panel('Front',l,top,h,front,side),panel('Back',l,top,h,back,side),
  panel('Left',d,depth,h,side,back),panel('Right',d,depth,h,side,front),roof
 ]
 return {l,d,h,top,depth,side,front,back,cut,...priceSkin(v,panels)}
}
export function priceSkin(v:Hood,panels:ReturnType<typeof panel>[]){
 const gross=panels.reduce((a,b)=>a+b.gross,0),net=panels.reduce((a,b)=>a+b.net,0)
 const kgM2=v.hoodDensity*v.hoodGauge/1000
 const rate=v.hoodBasis==='Per kg'?kgM2*v.hoodKg:v.hoodRate
 const cost=estimate(panels.map(p=>({part:p.name,sku:'Skin',unit:'m²',quantity:p.gross})),
  {version:1,currency:'INR',date:'2026-12-25',source:'Local sheet rates',
   rates:{Skin:{unit:'m²',paise:Math.round(100*rate),waste:v.hoodWaste}}},
  {labor:0,delivery:0,target:0,tax:0})
 const row=cost.rows[0]
 return {gross,net,mass:net*kgM2,
  bill:row.bill!,purchaseKg:row.bill!*kgM2,total:cost.total!,price:row.price!,
  panels:panels.map(p=>({...p,mass:p.net*kgM2,paise:cost.allocation.get(p.name)!}))}
}
export type Canopy=ReturnType<typeof canopy>
// Start manual sizing with the dimensions visible in the sketch, even on small hoods.
export function selectSize(id:string,choice:string,values:Changes):Changes{
 const change={[id]:choice},v=values as Hood
 if(id==='hoodSizing'&&choice==='Custom'){
  const r=cap(v)
  return {...change,hoodTop:r.top,hoodTopDepth:r.depth}
 }
 if(id!=='holeMode'||!['Round','Rectangle'].includes(choice))return change
 const {top,depth}=cap(v)
 const cut=opening({...v,holeMode:'Automatic'},top,depth)!
 if(choice==='Round')return {...change,holeDia:Math.min(v.holeDia,cut.d,cut.w),holeOffset:0,holeFront:0}
 return {...change,holeWidth:cut.w,holeDepth:cut.d,holeOffset:0,holeFront:cut.y+(cut.d-depth)/2}
}
export function hoodReport(v:Hood):Report{
 return skinReport(v,canopy(v))
}
export function skinReport(v:Hood,r:ReturnType<typeof priceSkin>):Report{
 return {details:r,warnings:[],summary:[['Panels',String(r.panels.length)],['Net skin',r.net.toFixed(3)+' m²'],
  ['Billable',r.bill.toFixed(3)+' m²'],['Net mass',r.mass.toFixed(2)+' kg'],['Sheet cost','₹'+(r.total/100).toFixed(2)]],
  rows:[['Face','Base mm','Top mm','Flat height mm','Left edge mm','Right edge mm','Top left inset mm','Top right inset mm','Gross m²','Opening m²','Net m²','Net kg','INR','Material'],
   ...r.panels.map(p=>[p.name,p.base,p.top,p.height,p.edgeA,p.edgeB,p.left,p.right,p.gross,p.opening,p.net,p.mass,p.paise/100,v.hoodMaterial])]}
}
