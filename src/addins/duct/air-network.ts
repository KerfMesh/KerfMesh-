import {airLoss} from '../../sdk/airflow'
import {totalDemand} from './air-fields'
import type {Changes} from '../../sdk/studio'
import type {Site} from './site-plan'

type Profile=Site['p']
type Part=Site['parts'][number]
type Loss={straightPa:number;fittingsPa:number;peakMps:number}
type Path=Loss&{tapPa?:number;id:string;flow:number;additionalPa:number;totalPa:number}
type Span={id:string;flow:number;speedMps:number}
export type AirAnalysis={totalFlow:number;paths:Path[];critical?:string;missing:string[];spans:Span[]}
const speed=(p:Profile,flow:number)=>flow/3600/p.areaM2
const span=(id:string,p:Profile,flow:number):Span=>({id,flow,speedMps:speed(p,flow)})
export const kLabels={teeK:'T junction K',wyeK:'Y junction K',throughK:'Straight-through K',transitionK:'Transition K'}

function readK(values:Changes,missing:Set<string>,id:keyof typeof kLabels){
 const k=Number(values[id])
 if(k>=0&&k<=100)return k
 missing.add(kLabels[id])
 // Keep known subtotals for review. An incomplete network has no critical path.
 return 0
}
function run(v:Site['v'],loss:Loss,p:Profile,flow:number,lengthM:number,bends=0){
 if(lengthM<=0)return
 const r=airLoss({diameterM:p.hydraulicM,areaM2:p.areaM2,lengthM,flowM3s:flow/3600,
  density:v.rho,darcy:v.darcy,bends,elbowK:v.elbow,endK:0})
 loss.straightPa+=r.straightPa
 loss.fittingsPa+=r.fittingsPa
 loss.peakMps=Math.max(loss.peakMps,r.speedMps)
}
function fitting(v:Site['v'],loss:Loss,p:Profile,flow:number,k:number){
 const mps=speed(p,flow)
 loss.peakMps=Math.max(loss.peakMps,mps)
 loss.fittingsPa+=k*v.rho*mps*mps/2
}
function finish(v:Site['v'],loss:Loss,id:string,p:Profile,flow:number):Path{
 fitting(v,loss,p,flow,v.terminal)
 return {...loss,id,flow,additionalPa:v.additionalPa,totalPa:loss.straightPa+loss.fittingsPa+v.additionalPa}
}
function inlet(v:Site['v'],loss:Loss,l:Part,flow:number,turn:boolean,missing:Set<string>){
 if(turn)fitting(v,loss,l.fromP,flow,v.elbow)
 if(l.taperM){
  // A transition replaces straight stock. Reference K to the smaller port.
  const p=l.fromP.areaM2<l.p.areaM2?l.fromP:l.p
  fitting(v,loss,p,flow,readK(v,missing,'transitionK'))
 }
}
function demands(s:Site,values:Changes,missing:Set<string>){
 if(!s.parts.length)missing.add('Place a main span.')
 if(!(s.v.flow>0&&Number.isFinite(s.v.flow)))missing.add('Main flow')
 return s.branches.map(b=>{
  const flow=Number(values['air'+b.id.slice(1)])
  if(!(flow>0&&Number.isFinite(flow)))missing.add(b.id+' flow')
  return {b,flow}
 })
}
function branchPath(s:Site,common:Loss,b:Site['branches'][number],flow:number,missing:Set<string>){
 const lateral={...common},hood=s.branchHoods.find(h=>h.id===b.id)
 run(s.v,lateral,b.p,flow,b.lengthM+(hood?.drop??0),Number(!!hood))
 fitting(s.v,lateral,b.p,flow,readK(s.v,missing,b.kind==='T'?'teeK':'wyeK'))
 return {...finish(s.v,lateral,b.id,b.p,flow),tapPa:common.straightPa+common.fittingsPa}
}
// Traverse from the fan to terminals, opposite exhaust flow. At each tap copy
// the shared loss, then calculate the two paths at their respective velocities.
export function analyzeAir(s:Site):AirAnalysis{
 const {v}=s,values:Changes=v,missing=new Set(s.issues)
 const taps=demands(s,values,missing)
 const paths:Path[]=[],spans:Span[]=[]
 if(missing.size)return {paths,spans,totalFlow:0,missing:[...missing]}
 const totalFlow=totalDemand(values)!
 const ordered=[...taps].sort((a,b)=>a.b.at-b.b.at)
 const common:Loss={straightPa:0,fittingsPa:0,peakMps:0}
 if(s.fan)run(v,common,s.p,totalFlow,s.fan.length,s.fan.bends)
 let flow=totalFlow
 for(const [i,l] of s.parts.entries()){
  spans.push(span(l.id,l.p,flow))
  inlet(v,common,l,flow,i>0&&values['way'+i]!==values['way'+(i+1)],missing)
  let start=l.taperM
  for(const {b,flow:take} of ordered){
   if(b.parent!==l.id)continue
   run(v,common,l.p,flow,b.at-start)
   paths.push(branchPath(s,common,b,take,missing))
   flow-=take
   fitting(v,common,l.p,flow,readK(v,missing,'throughK'))
   start=b.at
  }
  run(v,common,l.p,flow,l.lengthM-start)
 }
 if(s.equipment)run(v,common,s.tip,v.flow,s.equipment.drop,Number(s.prior!=='Down'))
 paths.sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)))
 paths.unshift(finish(v,common,'Main',s.tip,v.flow))
 for(const {b,flow} of taps)spans.push(span(b.id,b.p,flow))
 const critical=missing.size?undefined:paths.reduce((a,b)=>a.totalPa>=b.totalPa?a:b).id
 return {paths,spans,totalFlow,missing:[...missing],critical}
}
