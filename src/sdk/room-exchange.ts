import {floorPlan,type Footplan} from './floor'
import type {Obstruction} from './routing'
import type {XYZ} from './contracts'
export type Portal={kind:'Door'|'Window';face:'Back'|'Left';start:number;width:number;height:number;bottom:number;hinge?:'Left'|'Right'}
export type SpaceFile={format:'km.space';version:1;units:'m';id:string;revision:number;plan:Footplan;obstacles:Obstruction[];openings?:Portal[]}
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
 const {format,version,units,id,revision,plan,obstacles,openings}=JSON.parse(text)
 if(format!=='km.space'||version!==1||units!=='m'||typeof id!=='string'||!/^[-a-z0-9]{1,60}$/.test(id)||
    !Number.isSafeInteger(revision)||revision<0)throw Error('Unsupported room snapshot.')
 return {format,version,units,id,revision,...geometry(plan,obstacles),...portals(plan,openings)}
}
function geometry(r:Footplan,items:Obstruction[]){
 const {width,depth,height,shape,cutWidth,cutDepth}=r
 const plan={width,depth,height,shape,cutWidth,cutDepth,
  ...(r.cutX!==undefined?{cutX:r.cutX}:{}),...(r.cutZ!==undefined?{cutZ:r.cutZ}:{})}
 floorPlan(plan)
 if(!Array.isArray(items)||items.length>40||new Set(items.map(o=>o.id)).size!==items.length)
  throw Error('Invalid obstacles.')
 return {plan,obstacles:items.map(o=>obstacle(o,[width,height,depth]))}
}

function isDoor({kind,face,bottom,start,width,hinge}:Portal,plan:Footplan){
 return kind==='Door'&&face==='Back'&&bottom===0&&start+width<=plan.width+1e-7&&['Left','Right'].includes(hinge!)
}
function bounded(row:Portal,plan:Footplan){
 const {start,width,height,bottom}=row
 return [start,width,height,bottom].every(Number.isFinite)&&start>=0&&bottom>=0&&width>0&&height>0&&height+bottom<=plan.height+1e-7
}
function portal(plan:Footplan,row:Portal):Portal{
 const {kind,face,start,width,height,bottom,hinge}=row
 if(!bounded(row,plan))throw Error('Invalid opening dimensions.')
 if(isDoor(row,plan))
  return {kind,face,start,width,height,bottom,hinge}
 if(kind==='Window'&&face==='Left'&&start+width<=plan.depth+1e-7&&hinge===undefined)
  return {kind,face,start,width,height,bottom}
 throw Error('Unsupported wall or opening.')
}
function portals(plan:Footplan,entries?:Portal[]){
 if(entries===undefined)return {}
 if(!Array.isArray(entries)||entries.length>2||new Set(entries.map(a=>a.face)).size!==entries.length)
  throw Error('Expected distinct door and window walls.')
 return {openings:entries.map(a=>portal(plan,a))}
}
