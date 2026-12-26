import type {XYZ} from '../../sdk/contracts'
import type {Obstruction} from '../../sdk/routing'
import type {V} from './model'
import type {crossSection} from './section'
import {routes} from './site-fields'

type Profile=ReturnType<typeof crossSection>
type Axis=0|2
function shift(a:XYZ,i:number,by:number):XYZ{
 const b:XYZ=[...a]
 b[i]=+(a[i]+by).toFixed(6)
 return b
}
function wallAxis(wall:string):Axis{return wall==='Left'||wall==='Right'?0:2}
function orientation(v:V,first:string){
 const direct=v.blower===routes[0],roof=v.blower!==routes[2]
 const wall=direct?first:v.exitWall
 const axis=wallAxis(wall)
 const sign=wall==='Left'||wall==='Back'?-1:1
 const edge=sign<0?0:axis===0?v.width:v.depth
 if(roof&&v.roofLevel<v.height)throw Error('Enter the roof height above the kitchen floor, at least '+v.height+' m.')
 if(!direct&&first===wall)throw Error('This exit would double back along S1. Choose another wall.')
 return {direct,roof,axis,sign,edge}
}
function opening(v:V,p:Profile,direct:boolean,axis:Axis,exit:XYZ){
 const swap=direct&&axis===0
 const [w,h]=swap?[p.height,p.width]:[p.width,p.height]
 checkEdges(v,direct,axis,exit,v.openingWidth||w,v.openingHeight||h)
 if((v.openingWidth||w)<w||(v.openingHeight||h)<h)
  throw Error('Opening too small. The duct needs at least '+w+' × '+h+' mm before allowances.')
 return {w,h,known:Math.min(v.openingHeight,v.openingWidth)>0,surface:direct?'Roof':v.exitWall+' wall'}
}
function checkEdges(v:V,direct:boolean,axis:Axis,exit:XYZ,w:number,h:number){
 const along=direct||axis===2?0:2
 const up=direct?2:1
 const size=[v.width,v.height,v.depth]
 const fits=(i:number,mm:number)=>exit[i]>=mm/2000-1e-6&&exit[i]<=size[i]-mm/2000+1e-6
 if(!fits(along,w)||!fits(up,h))throw Error('The opening extends past an edge. Adjust the start position or opening size.')
}
function checkPath(points:XYZ[],p:Profile,obstacles:Obstruction[],gap:number){
 for(const [i,b] of points.slice(1).entries()){
  const a=points[i]
  const r=Math.max(p.width,p.height)/2000
  const pad=[r,a[1]===b[1]?p.height/2000:0,r]
  for(const other of obstacles){
   const blocked=a.every((x,j)=>Math.max(x,b[j])+pad[j]+gap>other.min[j]+1e-6&&Math.min(x,b[j])-pad[j]-gap<other.max[j]-1e-6)
   if(blocked)throw Error('Blower route crosses '+other.id+' or its clearance. Change the exit or start position.')
  }
 }
}
function fitFan(v:V,center:XYZ,half:number){
 for(const i of [0,2]){
  const size=i===0?v.width:v.depth
  if(center[i]-half<0||center[i]+half>size)throw Error('Keep the blower footprint on the roof. Adjust reach or move the start.')
 }
}
function route(v:V,start:XYZ,first:string){
 const {direct,roof,axis,sign,edge}=orientation(v,first)
 const high=v.roofLevel+v.roofInlet
 const exit=direct?shift(start,1,v.roofLevel-start[1]):shift(start,axis,edge-start[axis])
 const points=[start,exit]
 let inward=sign
 if(!direct){
  points.push(shift(exit,axis,sign*v.fanReach))
  if(roof){
   points.push(shift(points.at(-1)!,1,high-start[1]))
   inward=-sign
   points.push(shift(points.at(-1)!,axis,inward*2*v.fanReach))
  }
 }else{
  points.push(shift(exit,1,v.roofInlet))
  points.push(shift(points.at(-1)!,axis,sign*v.fanReach))
 }
 return {points,exit,axis,sign:inward,roof,direct}
}
export function blowerRoute(v:V,p:Profile,start:XYZ,first:string,objects:Obstruction[],runs:Obstruction[]){
 if(v.blower==='Off')return
 if(!runs.length)throw Error('Add the first pipe before placing a blower.')
 const path=route(v,start,first)
 const {points,axis,sign,roof,direct}=path
 const port=points.at(-1)!,half=Math.max(.28,Math.max(p.width,p.height)/2000+.08)
 const center=shift(port,axis,half*sign)
 const floor=roof?v.roofLevel:0
 if(center[1]-floor<half)throw Error('Leave more height below the blower inlet.')
 if(roof)fitFan(v,center,half)
 if(v.fanReach<Math.max(p.width,p.height)/2000)throw Error('Increase reach to clear the wall or riser.')
 const cut=opening(v,p,direct,axis,path.exit)
 checkPath(points,p,objects,v.gap/1000)
 checkPath(points,p,runs.slice(1),0)
 const spans=points.slice(1).map((b,i)=>{
  const a=points[i],lengthM=Math.hypot(...a.map((x,j)=>b[j]-x))
  return {a,b,lengthM,supports:[],id:(i?'Outdoor ':'To opening ')+(i+1)}
 })
 const bends=direct?2:Number((first==='Right'||first==='Left')!==(axis===0))+(roof?2:0)
 const length=spans.reduce((n,s)=>n+s.lengthM,0)
 return {...path,spans,cut,bends,center,port,floor,half,length,outdoor:length-spans[0].lengthM}
}
export type Blower=NonNullable<ReturnType<typeof blowerRoute>>
export function extent(v:V,fan?:Blower){
 const low:XYZ=[0,0,0],high:XYZ=[v.width,v.height,v.depth]
 if(fan)for(const point of [...fan.points,fan.center]){
  for(const i of [0,1,2]){
   low[i]=Math.min(low[i],point[i]-fan.half)
   high[i]=Math.max(high[i],point[i]+fan.half+(i===1?.35:0))
  }
 }
 const center=high.map((n,i)=>(n+low[i])/2) as XYZ
 const radius=Math.hypot(...high.map((n,i)=>n-center[i]))
 return {center,radius,low,high}
}
