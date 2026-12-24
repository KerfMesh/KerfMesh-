import type {XYZ} from './contracts'
export type Obstruction={id:string;min:XYZ;max:XYZ}
const point=(q:XYZ)=>q.length===3&&q.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6)
function blocks(a:XYZ,b:XYZ,o:Obstruction,pad:number){
 return a.every((n,i)=>Math.max(n,b[i])>=o.min[i]-pad&&Math.min(n,b[i])<=o.max[i]+pad)
}
/** Try the six monotone orthogonal paths. An unresolved result may need a detour. */
export function orthogonalRoute(from:XYZ,to:XYZ,obstacles:Obstruction[],radiusM:number,clearanceM:number){
 const pad=radiusM+clearanceM
 if(!point(from)||!point(to)||!Number.isFinite(pad)||radiusM<=0||clearanceM<0||obstacles.length>1000)
  throw Error('Invalid routing case')
 if(obstacles.some(o=>!o.id||!point(o.min)||!point(o.max)||o.max.some((v,i)=>v<o.min[i])))throw Error('Invalid obstacle')
 const options=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]
 return options.map(order=>candidate(order,from,to,obstacles,pad)).sort((a,b)=>a.blockers.length-b.blockers.length)[0]
}
function candidate(order:number[],from:XYZ,to:XYZ,obstacles:Obstruction[],pad:number){
 const points:XYZ[]=[[...from]],ids=new Set<string>()
 let lengthM=0
 for(const axis of order){
  const a=points.at(-1)!,b:[number,number,number]=[...a]
  if(a[axis]===to[axis])continue
  b[axis]=to[axis]
  for(const o of obstacles)if(blocks(a,b,o,pad))ids.add(o.id)
  lengthM+=Math.abs(b[axis]-a[axis]);points.push(b)
 }
 if(!lengthM)throw Error('Distinct endpoints required')
 return {points,lengthM,bends:points.length-2,blockers:[...ids],resolved:ids.size===0}
}
