// The editor keeps one value in the source field's unit. Formatting a different
// display unit never changes that number, even across repeated switches.
const length:Record<string,number>={mm:1,cm:10,m:1000,in:25.4,ft:304.8}
const flow:Record<string,number>={'m³/h':1,CFM:60*.3048**3,'L/s':3.6}
const families=[length,flow,{'m/s':1,'ft/min':.3048/60},{Pa:1,kPa:1000}]

export function units(base:string){
 const factors=families.find(f=>Object.hasOwn(f,base))??{[base]:1}
 const ratio=(unit:string)=>factors[unit]/factors[base]
 return {
  choices:Object.keys(factors),
  display:(value:number,unit:string)=>+(value/ratio(unit)).toPrecision(12),
  read:(value:number,unit:string)=>unit===base?value:+(value*ratio(unit)).toPrecision(14)
 }
}

export function advance(value:number,delta:number,min:number,max:number){
 const start=Number.isFinite(value)?value:0
 return Math.min(max,Math.max(min,+(start+delta).toPrecision(14)))
}

export function increments(places:number){
 return [1,10,100,1000,.1,.01,.001].filter(n=>n>=10**-places)
}
