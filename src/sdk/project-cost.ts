import type {Unit} from './estimate'

const factors={mm:['m',1000],cm:['m',100],m:['m',1],'mm²':['m²',1000000],'cm²':['m²',10000],'m²':['m²',1],each:['each',1]} as const
export function netQuantity(value:number,from:keyof typeof factors,to:Unit){
 if(!Object.hasOwn(factors,from)||factors[from][0]!==to||!Number.isFinite(value)||value<=0||
  (from==='each'&&!Number.isSafeInteger(value)))throw Error('Incompatible quantity or unit')
 return value/factors[from][1]
}
export type RoomCost={id:string;currency:'INR';total:number|null;target:number}
/** Aggregate independent orders. Packs and taxes have already been rounded per room. */
export function projectCost(rooms:readonly RoomCost[]){
 const ids=new Set<string>()
 let known=0,target=0,missing=0
 for(const row of rooms){
  if(typeof row.id!=='string'||!row.id||ids.has(row.id)||row.currency!=='INR')throw Error('Duplicate room or unsupported currency')
  ids.add(row.id)
  if(row.total===null)missing++
  else if(Number.isSafeInteger(row.total)&&row.total>=0)known+=row.total
  else throw Error('Invalid room total')
  if(!Number.isSafeInteger(row.target)||row.target<0)throw Error('Invalid target')
  target+=row.target
  if(![known,target].every(Number.isSafeInteger))throw Error('Project amount exceeds supported range')
 }
 return {known,target,missing,total:missing?null:known,variance:missing?null:target-known}
}
