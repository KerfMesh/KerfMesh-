import {airLoss,type AirCase,fanPoint} from './airflow'
import {conduction} from './beam-report'
type Layer={thicknessM:number;conductivityWmK:number;source:string}
const positive=(x:number)=>Number.isFinite(x)&&x>0
function bound(estimate:number,fraction:number){
 if(!Number.isFinite(estimate)||!Number.isFinite(fraction)||fraction<0||fraction>1)throw Error('Check uncertainty.')
 const delta=Math.abs(estimate)*fraction,low=estimate-delta,high=estimate+delta
 if(![low,high].every(Number.isFinite))throw Error('Range exceeded.')
 return {estimate,low,high}
}
// Fractional variation is applied only to the specified input, never a confidence interval.
export function thermal(layers:Layer[],areaM2:number,deltaK:number,variation:number){
 const result=conduction(layers,areaM2,deltaK)
 return {version:1,boundary:{layers:structuredClone(layers),areaM2,deltaK,variation},
  ...result,heatW:bound(result.watts,variation),varied:'Temperature difference'}
}
export function ventilation(c:AirCase,shutoffPa:number,freeM3s:number,variation:number){
 const point=fanPoint(c,shutoffPa,freeM3s)
 if(!point)throw Error('Supply a fan curve.')
 const range=bound(shutoffPa,variation)
 const flow=(p:number)=>p===0?0:fanPoint(c,p,freeM3s)!.flowM3s
 const residualPa=point.pressurePa-airLoss({...c,flowM3s:point.flowM3s}).totalPa
 return {version:1,boundary:{...c,shutoffPa,freeM3s,variation},varied:'Shutoff pressure',
  method:'Single steady duct and quadratic fan. Fixed density, no leaks or branches.',
  point,residualPa,flowM3s:{estimate:point.flowM3s,low:flow(range.low),high:flow(range.high)}}
}
// Integrate uniform sky radiance over a circular opening coaxial with the receiver.
export function daylight(radiusM:number,heightM:number,transmission:number,skyLux:number,variation:number){
 if(![radiusM,heightM,skyLux].every(positive)||!Number.isFinite(transmission)||transmission<0||transmission>1)
  throw Error('Check aperture geometry and optical inputs.')
 const theta=Math.atan2(radiusM,heightM)
 const fraction=Math.sin(theta)**2,illuminanceLux=bound(skyLux*transmission*fraction,variation)
 const levels=[8,16,32,64].map(n=>{
  const step=theta/n
  let lux=0
  for(let i=0;i<n;i++)lux+=skyLux*transmission*step*Math.sin(2*(i+.5)*step)
  return {intervals:n,lux,errorLux:Math.abs(lux-illuminanceLux.estimate)}
 })
 return {version:1,boundary:{radiusM,heightM,transmission,skyLux,variation},varied:'Exterior diffuse illuminance',
  method:'Uniform diffuse sky, horizontal sensor below circular roof light. No direct sun, obstruction or reflections.',
  fraction,illuminanceLux,levels}
}
