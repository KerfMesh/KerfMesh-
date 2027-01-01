import type {AirAnalysis} from './air-network'
import type {Site} from './site-plan'

type Path=AirAnalysis['paths'][number]
type Row={id:string;flow:number;unbalancedFlow?:number;trimPa:number;trimK:number;balancedPa:number}
export type AirBalance={rows:Row[];dutyPa?:number;issue?:string}
const positive=(n:number)=>Number.isFinite(n)&&n>0
const loss=(p:Path)=>p.straightPa+p.fittingsPa
const station=(b:Site['branches'][number])=>Number(b.parent.slice(1))

// Reduce the network from Main back to the fan. At each tap the remaining
// trunk and its lateral are parallel loads, each with pressure = R × flow².
// Differences of tap pressures isolate only the intervening shared duct.
// The common fixed Pa allowance cancels out of the split.
function openFlows(s:Site,a:AirAnalysis){
 const paths=new Map(a.paths.map(p=>[p.id,p]))
 const main=paths.get('Main')!
 const taps=[...s.branches].sort((x,y)=>station(y)-station(x)||y.at-x.at)
 const splits:{id:string;fraction:number}[]=[]
 let downstream=main.flow,prior=loss(main),equivalent=0
 for(const {id} of taps){
  const p=paths.get(id)!
  if(p.tapPa===undefined||p.tapPa<0||p.tapPa>prior)return
  const branch=(loss(p)-p.tapPa)/p.flow**2
  const through=equivalent+(prior-p.tapPa)/downstream**2
  if(!positive(branch)||!positive(through))return
  const fraction=Math.sqrt(through)/(Math.sqrt(through)+Math.sqrt(branch))
  splits.push({id,fraction})
  equivalent=branch*fraction**2
  downstream+=p.flow
  prior=p.tapPa
 }
 // Apply the splits in physical order at the specified total fan flow.
 const flows=new Map<string,number>()
 let remaining=a.totalFlow
 for(const {id,fraction} of splits.reverse()){
  const side=remaining*fraction
  flows.set(id,side)
  remaining-=side
 }
 flows.set('Main',remaining)
 return flows
}

function matches(s:Site,a:AirAnalysis){
 const targets=new Map([['Main',s.v.flow]])
 const values:Record<string,unknown>=s.v
 for(const b of s.branches)targets.set(b.id,Number(values['air'+b.id.slice(1)]))
 if(targets.size!==a.paths.length||!positive(a.totalFlow)||!positive(s.v.rho))return false
 let total=0
 for(const p of a.paths){
  if(!positive(p.flow)||p.flow!==targets.get(p.id)||!positive(p.totalPa))return false
  targets.delete(p.id)
  total+=p.flow
 }
 return Math.abs(total-a.totalFlow)<=total*1e-10
}

// Trim each easier path at its own terminal, leaving the critical path open.
// Use the tip profile at the outlet, even when upstream speeds are higher.
export function balanceAir(s:Site,a:AirAnalysis):AirBalance{
 const critical=a.paths.find(p=>p.id===a.critical)
 if(a.missing.length)return {rows:[],issue:'Needed for balance · '+a.missing.join(', ')}
 if(!critical||s.issues.length||!matches(s,a))return {rows:[],issue:'Review the drawing and outlet flows before balancing.'}
 const dutyPa=critical.totalPa,flows=openFlows(s,a)
 const areas=new Map(s.branches.map(b=>[b.id,b.p.areaM2]))
 areas.set('Main',s.tip.areaM2)
 const rows:Row[]=[]
 for(const p of a.paths){
  const speed=p.flow/3600/areas.get(p.id)!
  const trimPa=dutyPa-p.totalPa
  const trimK=trimPa/(s.v.rho*speed**2/2)
  if(trimPa<0||!Number.isFinite(trimK))return {rows:[],issue:'Check pressure and terminal sizes.'}
  rows.push({id:p.id,flow:p.flow,unbalancedFlow:flows?.get(p.id),trimPa,trimK,balancedPa:p.totalPa+trimPa})
 }
 if(!flows)return {rows,dutyPa,issue:'Unbalanced flows unavailable. Check branch resistance.'}
 return {rows,dutyPa}
}
