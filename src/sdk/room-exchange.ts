import {floorPlan,type Footplan} from './floor'
import type {Obstruction} from './routing'
import type {XYZ} from './contracts'
export type SpaceFile={format:'km.space';version:1;units:'m';id:string;revision:number;plan:Footplan;obstacles:Obstruction[]}
function point(q:XYZ,limits:XYZ){
 return Array.isArray(q)&&q.length===3&&q.every((n,i)=>Number.isFinite(n)&&n>=-1e-6&&n<=limits[i]+1e-6)
}
function obstacle(o:Obstruction,limits:XYZ){
 if(typeof o?.id!=='string'||!/^[-a-z0-9]{1,60}$/.test(o.id)||!point(o.min,limits)||!point(o.max,limits)||
    o.min.some((n,i)=>n>=o.max[i]))throw Error('Invalid obstacle bounds.')
 return {id:o.id,min:[...o.min] as XYZ,max:[...o.max] as XYZ}
}
export function readSpace(text:string):SpaceFile{
 if(text.length>20000)throw Error('Room snapshot too large.')
 const {format,version,units,id,revision,plan,obstacles}=JSON.parse(text)
 if(format!=='km.space'||version!==1||units!=='m'||typeof id!=='string'||!/^[-a-z0-9]{1,60}$/.test(id)||
    !Number.isSafeInteger(revision)||revision<0)throw Error('Unsupported room snapshot.')
 return {format,version,units,id,revision,...geometry(plan,obstacles)}
}
function geometry(r:Footplan,items:Obstruction[]){
 const {width,depth,height,shape,cutWidth,cutDepth}=r
 const plan={width,depth,height,shape,cutWidth,cutDepth}
 floorPlan(plan)
 if(!Array.isArray(items)||items.length>40||new Set(items.map(o=>o.id)).size!==items.length)
  throw Error('Invalid obstacles.')
 return {plan,obstacles:items.map(o=>obstacle(o,[width,height,depth]))}
}
