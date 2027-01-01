import {toMetric} from './air-fields'
import {ratings} from './selection'

type Rating=typeof ratings[number]
export type FanPoint={flow:number;pa:number;shaftW:number}
export type FanRow={
 name:string;price:Rating['price'];page:number;motorHP:number
 points:FanPoint[];available?:number;operating?:FanPoint
 status:'match'|'short'|'outside'|'overload'
}
export type FanComparison={rows:FanRow[];suggested?:FanRow;issue?:string}

export const fanEdition='March 2022'
export const referenceDensity=1.2
const hpW=745.699872
const stepPa=249.08891/8

// S&P USA STXD_STXDe-Catalog_03302022 (selection.catalogue), PDF pp. 11–12.
// Type A with birdscreen. Each BHP sample pairs with the corresponding CFM
// sample from ratings. Brake horsepower is shaft power, separate from motor HP.
const power={
 fan10Low:{page:11,motorHP:1/4,bhp:[.06,.07,.08,.07]},
 fan10High:{page:11,motorHP:1/3,bhp:[.17,.18,.19,.20,.21,.22,.22,.22,.21]},
 fan12:{page:12,motorHP:1/2,bhp:[.19,.20,.22,.23,.25,.26,.26,.26]}
}
function between(a:FanPoint,b:FanPoint,pa:number):FanPoint{
 const t=(pa-a.pa)/(b.pa-a.pa)
 return {pa,flow:a.flow+t*(b.flow-a.flow),shaftW:a.shaftW+t*(b.shaftW-a.shaftW)}
}
// Allow roundoff when a published endpoint was entered in different units.
const covers=(value:number,required:number)=>value*(1+8*Number.EPSILON)>=required
function availableAt(points:FanPoint[],pa:number){
 const i=points.findIndex(p=>covers(p.pa,pa))
 if(i<0)return
 if(i===0||points[i].pa<=pa)return points[i].flow
 return between(points[i-1],points[i],pa).flow
}

// The balanced system has P = k Q². On each descending fan segment,
// Q = intercept - slope P. Take the positive root only if the intersection
// lies on that segment. Never extend the last segment toward shutoff.
function intersect(points:FanPoint[],flow:number,pa:number){
 if(pa===0)return points[0]
 const i=points.findIndex(p=>covers(p.pa,pa*(p.flow/flow)**2))
 if(i<=0)return
 const a=points[i-1],b=points[i]
 const slope=(a.flow-b.flow)/(b.pa-a.pa),intercept=a.flow+slope*a.pa
 const q=2*intercept/(1+Math.sqrt(1+4*slope*intercept*pa/flow**2))
 const pressure=pa*(q/flow)**2
 return between(a,b,Math.max(a.pa,Math.min(b.pa,pressure)))
}

function status(available:number|undefined,operating:FanPoint|undefined,flow:number,motorHP:number):FanRow['status']{
 if(available===undefined||!operating)return 'outside'
 if(operating.shaftW>motorHP*hpW)return 'overload'
 return covers(available,flow)?'match':'short'
}
function compare(r:Rating,flow:number,pa:number,ratio:number):FanRow{
 const {bhp,page,motorHP}=power[r.price]
 const points=r.cfm.map((cfm,i)=>({flow:toMetric(cfm,'CFM'),pa:stepPa*i*ratio,shaftW:bhp[i]*hpW*ratio}))
 const available=availableAt(points,pa),operating=intersect(points,flow,pa)
 return {name:r.name,price:r.price,page,motorHP,points,available,operating,status:status(available,operating,flow,motorHP)}
}

// m³/h, Pa, kg/m³. Standard air is assumed for the published data. AMCA
// 201-23 §6.1 at fixed speed and size scales pressure and shaft power with
// density. Other design losses are assumed to scale with flow squared.
export function compareFans(flow:number,pa:number,rho:number):FanComparison{
 if(!Number.isFinite(flow)||flow<=0||!Number.isFinite(pa)||pa<0)
  return {rows:[],issue:'Check design flow and static pressure.'}
 if(!Number.isFinite(rho)||rho<.5||rho>2)return {rows:[],issue:'Check air density (0.5–2 kg/m³).'}
 const rows=ratings.map(r=>compare(r,flow,pa,rho/referenceDensity))
 const rank=(r:FanRow)=>r.status==='match'?r.available!:Number.MAX_VALUE
 rows.sort((a,b)=>rank(a)-rank(b))
 return {rows,suggested:rows.find(r=>r.status==='match')}
}
