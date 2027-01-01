import type {XYZ} from '../../sdk/contracts'
import type {Obstruction} from '../../sdk/routing'
import type {Changes} from '../../sdk/studio'
import type {V} from './model'
import type {crossSection} from './section'
import {branchSlots,intersects,type outletsFor} from './network'
import {canopy} from './hood'

const round=(x:number)=>Math.round(x*1e6)/1e6
export function box(id:string,x:number,z:number,w:number,d:number,bottom:number,top:number):Obstruction{
 return {id,min:[x-w/2,bottom,z-d/2],max:[x+w/2,top,z+d/2]}
}
export function inside(b:Obstruction,v:V){
 return b.min.every((n,i)=>n>=-1e-6&&b.max[i]<=[v.width,v.height,v.depth][i]+1e-6)
}
export function touches(a:Obstruction,b:Obstruction,pad=0){
 return a.min.every((n,i)=>a.max[i]+pad>b.min[i]+1e-6&&n-pad<b.max[i]-1e-6)
}
// Conservative world bounds around the true collar-oriented footprint.
function rotatedBox(id:string,x:number,z:number,w:number,d:number,bottom:number,top:number,yaw:number){
 const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw))
 return box(id,x,z,(w*c+d*s)/1000,(d*c+w*s)/1000,bottom,top)
}
function outlet(v:V,way:string,p:ReturnType<typeof crossSection>){
 const across=way==='Right'||way==='Left'
 return canopy({...v,holeMode:p.round?'Round':'Rectangle',holeDia:p.width,holeOffset:0,holeFront:0,
  holeWidth:across?p.height:p.width,holeDepth:across?p.width:p.height})
}
export function equipment(v:V,end:XYZ,way:string,prior:string,p:ReturnType<typeof crossSection>,id='',yaw=0){
 if(v.station==='Run')return
 if(!v.legCount)throw Error('Place a section before the hood.')
 if(prior==='Up')throw Error('Turn horizontally before connecting down to the top outlet.')
 const hood=outlet(v,way,p)
 const top=v.rimLevel+hood.h/1000,drop=round(end[1]-top)
 checkDrop(prior,drop,p.height)
 const label=id?id+' ':''
 const ox=-hood.l/2000,oz=-(hood.back+hood.depth/2)/1000
 const cos=Math.cos(yaw),sin=Math.sin(yaw)
 const origin:XYZ=[end[0]+ox*cos-oz*sin,v.rimLevel,end[2]+ox*sin+oz*cos]
 const shift=oz+hood.d/2000,x=end[0]-shift*sin,z=end[2]+shift*cos
 const shell=rotatedBox(label+'Hood',x,z,hood.l,hood.d,v.rimLevel,top,yaw)
 const bench=v.station==='Grill'?box('Grill table',x,z,v.benchWidth/1000,v.benchDepth/1000,0,v.benchHeight/1000+.15):undefined
 if(bench&&bench.max[1]>=v.rimLevel)throw Error('The grill intersects the hood.')
 const neck=rotatedBox(label+'Drop',end[0],end[2],hood.cut!.w,hood.cut!.d,top,end[1],yaw)
 return {id,p,end,origin,yaw,rim:v.rimLevel,hood,shell,bench,neck,top,drop}
}
function checkDrop(prior:string,drop:number,height:number){
 if(prior==='Down'&&drop<0)throw Error('The pipe ends below the outlet. Shorten the drop or lower the hood rim.')
 if(prior!=='Down'&&drop<=height/2000)throw Error('Lower the hood rim or reduce the ceiling gap to leave room for a drop.')
}
export function checkStation(e:ReturnType<typeof equipment>,objects:Obstruction[],v:V,issues:string[]){
 if(!e)return
 for(const part of [e.shell,e.neck,e.bench]){
  if(!part)continue
  if(!inside(part,v))issues.push(part.id+' extends outside the room.')
  for(const o of objects)if(touches(part,o))issues.push(part.id+' intersects '+o.id+'.')
 }
}

type Branch=ReturnType<typeof outletsFor>[number]
function value(n:unknown,base:number,lo:number,hi:number,name:string){
 if(n===0||n===undefined)return base
 if(typeof n!=='number'||!Number.isFinite(n)||n<lo||n>hi)throw Error('Check '+name+' ('+lo+'–'+hi+').')
 return n
}
function mounting(v:V,values:Changes,i:number,b:Branch){
 const hoodLength=value(values['hoodLen'+i],v.hoodLength,300,12000,'rim length in mm')
 const hoodDepth=value(values['hoodDep'+i],v.hoodDepth,200,5000,'rim depth in mm')
 const rimLevel=value(values['hoodRim'+i],v.rimLevel,.5,9,'rim level in m')
 // A rectangular riser retains its wide axis across the branch. Rotate the
 // canopy around the collar for a wye instead of stretching the opening.
 const dx=b.b[0]-b.a[0],dz=b.b[2]-b.a[2]
 const yaw=b.p.round?0:-Math.sign(dx*dz)*Math.PI/4
 const override={...v,station:'Hood',hoodLength,hoodDepth,rimLevel}
 return equipment(override,b.b,dz?'Front':'Right','Horizontal',b.p,b.id,yaw)!
}
export type BranchHood=ReturnType<typeof mounting>
export function branchEquipment(v:V,values:Changes,branches:Branch[],obstacles:Obstruction[],occupied:Obstruction[],issues:string[]){
 const hoods:BranchHood[]=[]
 for(const i of branchSlots){
  if(values['hoodOn'+i]!=='On')continue
  const id='B'+i,branch=branches.find(b=>b.id===id)
  if(!branch)throw Error('Disconnect the '+id+' hood before removing its branch.')
  let e:BranchHood
  try{e=mounting(v,values,i,branch)}catch(err){throw Error(id+' hood · '+(err as Error).message)}
  checkStation(e,[...obstacles,...occupied],v,issues)
  for(const other of branches){
   if(other===branch)continue
   if(intersects(other,e.shell,v.gap/1000)||intersects(other,e.neck,v.gap/1000))issues.push(id+' hood intersects '+other.id+' or its clearance.')
  }
  occupied.push(e.shell,e.neck)
  hoods.push(e)
 }
 return hoods
}
export function hoodPanels(main:ReturnType<typeof equipment>,others:BranchHood[]){
 if(!main&&!others.length)return
 let gross=main?.hood.gross??0,total=main?.hood.total??0
 for(const e of others){gross+=e.hood.gross;total+=e.hood.total}
 return {count:others.length+Number(!!main),gross,total}
}
