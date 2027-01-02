/** For non-circular runs supply the actual free area and hydraulic diameter. */
export type AirCase={diameterM:number;areaM2?:number;lengthM:number;flowM3s:number;density:number;darcy:number;bends:number;elbowK:number;endK:number}
function valid(c:AirCase){
 if(![c.diameterM,c.lengthM,c.flowM3s,c.density,c.darcy].every(n=>Number.isFinite(n)&&n>0&&n<1e5)||
  !Number.isInteger(c.bends)||c.bends<0||c.bends>1000||![c.elbowK,c.endK].every(n=>Number.isFinite(n)&&n>=0&&n<=1e4))
  throw Error('Invalid airflow inputs.')
}
/** Incompressible, fixed Darcy friction factor and loss coefficients. */
export function airSpeed(flowM3s:number,areaM2:number){return flowM3s/areaM2}
export function airLoss(c:AirCase){
 valid(c)
 const area=c.areaM2??(Math.PI*c.diameterM**2/4)
 if(!Number.isFinite(area)||area<=0)throw Error('Invalid free area.')
 const speedMps=airSpeed(c.flowM3s,area)
 const dynamicPa=c.density*speedMps**2/2
 const straightPa=dynamicPa*c.darcy*c.lengthM/c.diameterM,fittingsPa=dynamicPa*(c.bends*c.elbowK+c.endK)
 const totalPa=straightPa+fittingsPa
 if(!Number.isFinite(totalPa)||totalPa<=0)throw Error('Loss outside numeric range.')
 return {speedMps,dynamicPa,straightPa,fittingsPa,totalPa}
}
export function fanPoint(c:AirCase,shutoffPa:number,freeM3s:number){
 const loss=airLoss(c)
 if(![shutoffPa,freeM3s].every(n=>Number.isFinite(n)&&n>=0))throw Error('Invalid fan data.')
 if(!shutoffPa||!freeM3s)return
 const k=loss.totalPa/c.flowM3s**2
 const flowM3s=Math.sqrt(shutoffPa/(k+shutoffPa/freeM3s**2))
 const pressurePa=k*flowM3s**2
 if(![pressurePa,flowM3s].every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid fan operating point.')
 return {flowM3s,pressurePa,meetsDemand:flowM3s>=c.flowM3s-1e-10,curve:'Quadratic example, constant system coefficients'}
}
