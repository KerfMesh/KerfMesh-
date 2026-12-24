import {mechanismPose,type LocalBody} from './mechanism'
import {orthogonalRoute,type Obstruction} from './routing'
import type {XYZ} from './contracts'
export type Block={provider:string;part:string;revision:number;sizeM:XYZ}
export type Instance={frame:LocalBody;part:Block;link:'linked'|'independent'}
function bounds(id:string,size:XYZ,m:number[]):Obstruction{
 const half=(row:number)=>size.reduce((n,d,i)=>n+Math.abs(m[4*i+row])*d/2,0)
 const corner=(sign:number):XYZ=>[0,1,2].map(i=>m[12+i]+sign*half(i)) as XYZ
 return {id,min:corner(-1),max:corner(1)}
}
function compare(a:Obstruction,b:Obstruction){
 const distances=a.min.map((x,i)=>Math.max(x-b.max[i],b.min[i]-a.max[i]))
 const gapM=Math.hypot(...distances.map(x=>Math.max(0,x)))
 const overlapM=Math.max(0,-Math.max(...distances))
 const status=gapM>1e-9?'gap':overlapM>1e-9?'interference':'contact'
 return {pair:[a.id,b.id],status,gapM:status==='gap'?gapM:0,overlapM:status==='interference'?overlapM:0}
}
function identity(p:Block){
 if(![p.provider,p.part].every(s=>typeof s==='string'&&/^[-.\w]{1,80}$/.test(s))||
  !Number.isSafeInteger(p.revision)||p.revision<1)throw Error('Missing part reference.')
 if(p.sizeM.length!==3||!p.sizeM.every(n=>Number.isFinite(n)&&n>0&&n<=100))throw Error('Invalid block dimensions.')
 return p.provider+'/'+p.part+'@'+p.revision
}
function bill(parts:Instance[]){
 const groups=new Map<string,{reference:string;part:Block;ids:string[]}>()
 for(const {part,frame,link} of parts){
  const reference=identity(part),key=link==='linked'?reference:reference+'#'+frame.id
  if(!['linked','independent'].includes(link))throw Error('Invalid link mode.')
  const row=groups.get(key)??{reference:key,part:structuredClone(part),ids:[]}
  if(row.part.sizeM.some((n,i)=>n!==part.sizeM[i]))throw Error('Conflicting linked definitions.')
  row.ids.push(frame.id)
  groups.set(key,row)
 }
 return [...groups.values()].map(row=>({...row,quantity:row.ids.length}))
}
function blockBounds(m:number[],part:Block,id:string){
 // Exact for orthogonal block assemblies. Refuse oblique poses instead of claiming box gaps.
 if(m.slice(0,12).some(v=>Math.abs(v-Math.round(v))>1e-10))throw Error('Block checks require quarter turns.')
 return bounds(id,part.sizeM,m)
}
export function assemble(parts:Instance[],commands:Record<string,number>,revision:number,
 route:{from:XYZ;to:XYZ;radiusM:number;clearanceM:number}){
 if(parts.length>64)throw Error('Assembly exceeds 64 blocks.')
 const bom=bill(parts)
 const {poses}=mechanismPose({version:1,units:'SI',revision,bodies:parts.map(x=>x.frame)},commands)
 const occurrences=poses.map(({id,world,value},i)=>{
  const {frame,part,link}=parts[i]
  const box=blockBounds(world,part,id)
  return {id,world,value,box,link,definition:identity(part),sizeM:[...part.sizeM],parent:frame.parent,mate:structuredClone(frame.joint)}
 })
 const boxes=occurrences.map(x=>x.box)
 const clearance=boxes.flatMap((a,i)=>boxes.slice(i+1).map(b=>compare(a,b)))
 const path=orthogonalRoute(route.from,route.to,boxes,route.radiusM,route.clearanceM)
 return {version:1,revision,units:'SI',occurrences,bom,clearance,service:{...path,...structuredClone(route)}}
}
