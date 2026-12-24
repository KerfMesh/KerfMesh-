import {analyzeMember,type MemberInput} from '../../sdk/member'
import {planPanels} from '../../sdk/panel-planner'
import {tableCSV} from '../../sdk/studies'
import type {build} from './model'

type Design=ReturnType<typeof build>
type Board=Pick<Design['v'],'stockW'|'stockH'|'sheetPrice'>
export function shelfCases(input:MemberInput,loadKg:number){
 if(!Number.isFinite(loadKg)||loadKg<0||loadKg>75)throw Error('Invalid shelf load.')
 const force=loadKg*9.80665,L=input.spanM
 const scenarios=[['Empty',0],['Left quarter',.25],['Centre',.5],['Right quarter',.75],['Evenly spread',1]] as const
 const rows=scenarios.map(([name,fraction])=>{
  const points=fraction>0&&fraction<1?[{atM:L*fraction,downN:force}]:[]
  const r=analyzeMember({...input,selfWeight:true,uniformNpm:fraction===1?force/L:0,points})
  return {name,points,loadNpm:r.input.uniformNpm,leftN:r.reactionsN[0],rightN:r.reactionsN[1],
   sagMm:r.sag.downM*1000,atMm:r.sag.xM*1000,momentNm:r.bending.bendingNm,
   residualN:r.diagnostics.forceResidualN,residualNm:r.diagnostics.momentResidualNm}
 })
 const max=(key:'leftN'|'rightN'|'sagMm')=>rows.reduce((a,b)=>b[key]>a[key]?b:a)
 return {rows,left:max('leftN'),right:max('rightN'),sag:max('sagMm'),loadKg,
  basis:'Alternatives on one shelf including its own weight. Ideal end reactions only. Pin load sharing and capacity are unknown.'}
}

export function board({stockW,stockH,sheetPrice}:Board){return {stockW,stockH,sheetPrice}}
export function same(a:Board,b:Board){
 return a.stockW===b.stockW&&a.stockH===b.stockH&&a.sheetPrice===b.sheetPrice
}
function check(b:Board){
 if(!Number.isInteger(b.stockW)||b.stockW<500||b.stockW>4000||!Number.isInteger(b.stockH)||b.stockH<500||b.stockH>2500||
  !Number.isFinite(b.sheetPrice)||b.sheetPrice<0||b.sheetPrice>50000)throw Error('Check stock size and price.')
}
export type Request={values:Design['v'];parts:Design['panels']['parts'];offers:Board[]}
function quote(request:Request,stock:Board,example:boolean){
 const {values:v,parts}=request
 check(stock)
 const p=planPanels(parts,{widthMm:stock.stockW-2*v.margin,heightMm:stock.stockH-2*v.margin,kerfMm:v.kerf},v.grain==='Locked')
 const complete=!p.oversize.length
 const gross=p.sheets*stock.stockW*stock.stockH
 return {stock:board(stock),current:same(stock,v),example,missing:p.oversize.map(i=>i.id),
  sheets:complete?p.sheets:null,cuts:complete?p.operations.length:null,
  wasteM2:complete?Math.max(0,gross-p.areaMm2)/1e6:null,
  totalPaise:complete?p.sheets*Math.round(stock.sheetPrice*100):null}
}
export function compareStock(request:Request){
 const {values:v,offers}=request
 if(!Array.isArray(offers)||offers.length>4)throw Error('Keep at most four offers.')
 const choices=[board(v),...offers].filter((b,i,all)=>i===all.findIndex(a=>same(a,b)))
 const rows=choices.map(b=>quote(request,b,false))
 for(const [stockW,stockH] of [[1830,1220],[2440,1220],[2440,1525],[3050,1525]]){
  if(choices.some(b=>b.stockW===stockW&&b.stockH===stockH))continue
  const sheetPrice=Math.round(100*v.sheetPrice*stockW*stockH/(v.stockW*v.stockH))/100
  if(sheetPrice<=50000)rows.push(quote(request,{stockW,stockH,sheetPrice},true))
 }
 const current=rows[0].totalPaise
 const cost=(r:typeof rows[number])=>r.totalPaise??Infinity
 rows.sort((a,b)=>cost(a)-cost(b)||(a.wasteM2??Infinity)-(b.wasteM2??Infinity)||Number(b.current)-Number(a.current))
 return {rows,current,trim:v.margin,kerf:v.kerf,grain:v.grain}
}
export function stockCSV(report:ReturnType<typeof compareStock>){
 return tableCSV([['Basis','Length mm','Width mm','INR per sheet','Sheets','Board INR','Unused m²','Cuts','Missing','Trim mm','Kerf mm','Rotation'],
  ...report.rows.map(r=>[r.current?'Current':r.example?'Area estimate':'Kept',r.stock.stockW,r.stock.stockH,r.stock.sheetPrice,
   r.sheets??'',r.totalPaise===null?'':r.totalPaise/100,r.wasteM2??'',r.cuts??'',r.missing.join(' / '),report.trim,report.kerf,report.grain])])
}
