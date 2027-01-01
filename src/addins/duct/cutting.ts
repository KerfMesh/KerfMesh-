import {planPanels,type SheetStock} from '../../sdk/panel-planner'
import {nestPanels} from '../../sdk/panels'
import {tableCSV} from '../../sdk/studies'
import type {Blank} from './fabrication'
import type {V} from './model'

export {cuttingSVG} from './cutting-svg'
type Stock=SheetStock&{trimMm:number;locked:boolean}
type Placement=ReturnType<typeof nestPanels>['cuts'][number]
export type Cut=Placement&{part:Blank}
export type CutSheet={number:number;cuts:Cut[];material:string;gauge:number}
type Totals={count:number;grossMm2:number;wasteMm2:number;costPaise?:number}
export type CutPlan={
 stock:Stock;sheets:CutSheet[];baseline:Totals;optimized:Totals
 netMm2:number;trimMm2:number;shapeLossMm2:number;batched:boolean
 kerfMm2?:number;remnantMm2?:number
}
const eps=1e-7
const positive=(v:number)=>Number.isFinite(v)&&v>0

function settings(v:V):Stock{
 const {shopWidth:widthMm,shopHeight:heightMm,shopKerf:kerfMm,shopTrim:trimMm,shopGrain}=v
 const short=Math.min(widthMm,heightMm)-2*trimMm
 if(!positive(short)||!Number.isFinite(trimMm)||trimMm<0)throw Error('Leave usable stock after trimming all four edges.')
 if(!Number.isFinite(kerfMm)||kerfMm<0||kerfMm>=short)throw Error('Kerf must fit inside the trimmed sheet.')
 if(shopGrain!=='Free'&&shopGrain!=='Locked')throw Error('Select a grain direction.')
 return {widthMm,heightMm,kerfMm,trimMm,locked:shopGrain==='Locked'}
}
function validate(part:Blank){
 const {widthMm:w,heightMm:h,id}=part
 if(!id.trim()||!positive(w)||!positive(h)||!positive(part.gauge))throw Error('Check blank IDs, sizes and gauges.')
 if(!Number.isFinite(part.rate)||part.rate<0)throw Error('Check the sheet rate for '+id+'.')
 if(!positive(part.areaMm2)||part.areaMm2>w*h+eps)throw Error('Check the net area for '+id+'.')
 validateGeometry(part)
}
function validateGeometry(p:Blank){
 const inside=([x,y]:number[])=>x>=-eps&&y>=-eps&&x<=p.widthMm+eps&&y<=p.heightMm+eps
 if(p.outline.length<3||!p.outline.every(inside))throw Error('Outline outside '+p.id+'.')
 if(!p.folds.every(f=>inside(f.a)&&inside(f.b)))throw Error('Fold outside '+p.id+'.')
 const hole=p.hole
 if(hole&&(!positive(hole.w)||!positive(hole.d)||!inside([hole.x,hole.y])||!inside([hole.x+hole.w,hole.y+hole.d])))
  throw Error('Opening outside '+p.id+'.')
}
function groupByStock(parts:Blank[]){
 if(!parts.length)throw Error('No sheet blanks to place. Choose a sheet profile or include a hood.')
 if(parts.length>192)throw Error('Use up to 192 sheet blanks per job.')
 if(new Set(parts.map(p=>p.id)).size!==parts.length)throw Error('Duplicate blank IDs.')
 const groups=new Map<string,Blank[]>()
 for(const part of parts){
  validate(part)
  const key=JSON.stringify([part.material,part.gauge,part.rate])
  if(!groups.has(key))groups.set(key,[])
  groups.get(key)!.push(part)
 }
 return groups.values()
}

function checkFit(parts:Blank[],stock:SheetStock,locked:boolean){
 const fits=(w:number,h:number)=>w<=stock.widthMm&&h<=stock.heightMm
 for(const p of parts){
  if(fits(p.widthMm,p.heightMm)||(!locked&&fits(p.heightMm,p.widthMm)))continue
  const size=Math.ceil(p.widthMm)+' × '+Math.ceil(p.heightMm)
  const usable=stock.widthMm+' × '+stock.heightMm
  throw Error(p.id+' needs '+size+' mm. Usable stock is '+usable+' mm.'+
   (locked?' Check grain or sheet size.':' Increase the sheet size or reduce the blank.'))
 }
}
// SDK search is bounded at 64 parts. For larger lots, preserve the complete
// first-fit layout if it needs fewer sheets than the combined searches.
function optimize(parts:Blank[],stock:SheetStock,locked:boolean){
 checkFit(parts,stock,locked)
 if(parts.length<=64){
  const p=planPanels(parts,stock,locked)
  return {cuts:p.cuts,count:p.sheets,baseline:p.baselineSheets,kerfMm2:p.kerfMm2,remnantMm2:p.remnantMm2}
 }
 const initial=nestPanels(parts,stock,locked)
 const cuts:Placement[]=[]
 let count=0,kerfMm2=0,remnantMm2=0
 for(let i=0;i<parts.length;i+=64){
  const plan=planPanels(parts.slice(i,i+64),stock,locked)
  for(const cut of plan.cuts)cuts.push({...cut,sheet:cut.sheet+count})
  count+=plan.sheets
  kerfMm2+=plan.kerfMm2
  remnantMm2+=plan.remnantMm2
 }
 const baseline=initial.sheets
 // The legacy first-fit result has no blade paths. Report only combined
 // waste when this fallback wins, rather than estimating kerf from perimeters.
 if(count>baseline)return {cuts:initial.cuts,count:baseline,baseline}
 return {cuts,count,baseline,kerfMm2,remnantMm2}
}
function conflicts(a:Cut,b:Cut,kerf:number){
 const gap=kerf-eps
 return a.x+a.widthMm+gap>b.x&&b.x+b.widthMm+gap>a.x&&
  a.y+a.heightMm+gap>b.y&&b.y+b.heightMm+gap>a.y
}
function checkCut(c:Cut,others:Cut[],stock:Stock){
 const {widthMm:w,heightMm:h,trimMm:t}=stock
 if(c.x<t-eps||c.y<t-eps||c.x+c.widthMm>w-t+eps||c.y+c.heightMm>h-t+eps)
  throw Error('Trim conflict on '+c.id+'.')
 if(c.turned&&stock.locked)throw Error('Grain conflict on '+c.id+'.')
 if(others.some(o=>conflicts(o,c,stock.kerfMm)))throw Error('Kerf conflict on '+c.id+'.')
}
function addSheets(sheets:CutSheet[],parts:Blank[],stock:Stock,result:ReturnType<typeof optimize>){
 const offset=sheets.length
 const {material,gauge}=parts[0]
 const todo=new Map(parts.map(p=>[p.id,p]))
 for(let i=1;i<=result.count;i++)sheets.push({number:offset+i,cuts:[],material,gauge})
 for(const c of result.cuts){
  const part=todo.get(c.id),sheet=sheets[offset+c.sheet-1]
  if(!part||!sheet)throw Error('Invalid cut allocation.')
  todo.delete(c.id)
  const placed={...c,x:c.x+stock.trimMm,y:c.y+stock.trimMm,part,sheet:sheet.number}
  checkCut(placed,sheet.cuts,stock)
  sheet.cuts.push(placed)
 }
 if(todo.size)throw Error('Incomplete cut allocation.')
}
function total():Totals{return {count:0,grossMm2:0,wasteMm2:0,costPaise:0}}
function charge(t:Totals,count:number,stock:Stock,rate:number){
 const area=count*stock.widthMm*stock.heightMm,paise=Math.round(rate*100)
 t.count+=count
 t.grossMm2+=area
 if(!paise)t.costPaise=undefined
 if(t.costPaise!==undefined){
  t.costPaise+=Math.round(paise*area/1e6)
  if(!Number.isSafeInteger(t.costPaise))throw Error('Stock cost exceeds the pricing range.')
 }
}
// Group by like-for-like stock. Price complete sheets once, independent of
// percentage waste in the quotation. Lost area includes openings and offcuts.
export function cuttingPlan(v:V,parts:Blank[]):CutPlan{
 const stock=settings(v),{widthMm,heightMm,trimMm,kerfMm}=stock
 const usable={widthMm:widthMm-2*trimMm,heightMm:heightMm-2*trimMm,kerfMm}
 const sheets:CutSheet[]=[],baseline=total(),optimized=total()
 let batched=false,breakdown=true,kerfMm2=0,remnantMm2=0
 for(const group of groupByStock(parts)){
  const result=optimize(group,usable,stock.locked)
  addSheets(sheets,group,stock,result)
  charge(baseline,result.baseline,stock,group[0].rate)
  charge(optimized,result.count,stock,group[0].rate)
  if(group.length>64)batched=true
  if(result.kerfMm2===undefined||result.remnantMm2===undefined)breakdown=false
  else{
   kerfMm2+=result.kerfMm2
   remnantMm2+=result.remnantMm2
  }
 }
 const netMm2=parts.reduce((a,p)=>a+p.areaMm2,0)
 const shapeLossMm2=parts.reduce((a,p)=>a+Math.max(0,p.widthMm*p.heightMm-p.areaMm2),0)
 const trimMm2=sheets.length*(widthMm*heightMm-usable.widthMm*usable.heightMm)
 for(const t of [baseline,optimized])t.wasteMm2=Math.max(0,t.grossMm2-netMm2)
 const plan={stock,sheets,baseline,optimized,netMm2,trimMm2,shapeLossMm2,batched}
 return breakdown?{...plan,kerfMm2,remnantMm2}:plan
}
export function cuttingCSV(plan:CutPlan){
 const s=plan.stock
 return tableCSV([
  ['Sheet','Part ID','Part','Material','Gauge mm','Stock W mm','Stock H mm','Trim mm','Kerf mm',
   'Grain','Left mm','Top mm','Placed W mm','Placed H mm','Clockwise deg','Net m²'],
  ...plan.sheets.flatMap(sheet=>sheet.cuts.map(c=>[sheet.number,c.id,c.part.label,sheet.material,
   sheet.gauge,s.widthMm,s.heightMm,s.trimMm,s.kerfMm,s.locked?'Locked':'Free',
   c.x,c.y,c.widthMm,c.heightMm,c.turned?90:0,c.part.areaMm2/1e6]))
 ])
}
