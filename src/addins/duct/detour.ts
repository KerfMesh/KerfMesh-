import type {XYZ} from '../../sdk/contracts'
import type {Obstruction} from '../../sdk/routing'
import type {StudyDoc} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'
import {planPassage} from '../../sdk/lanes'
import {limit,vertical} from './site-fields'
import {advance,drawing,spanChanges,type Site} from './site-plan'

const round=(n:number)=>Math.round(n*1e6)/1e6
type Block={enter:number;exit:number;low:number;high:number}
type Path={corners:XYZ[];score:number;last:number}
type Plane={
 from:XYZ;axis:number;side:number;sign:number;distance:number
 low:number;high:number;blocks:Block[]
}
function plane(s:Site,to:XYZ,obstacles:Obstruction[],rise:boolean,rods:boolean):Plane{
 const {end:from,v,tip}=s
 const axis=from[0]===to[0]?2:0,side=rise?1:2-axis,fixed=3-axis-side
 const sign=Math.sign(to[axis]-from[axis]),distance=Math.abs(to[axis]-from[axis])
 const r=tip.width/2000+v.gap/1000,h=tip.height/2000+v.gap/1000
 const pad=[r,h,r]
 if(rise)pad[axis]=Math.max(r,h)
 const low=pad[side],high=[v.width,v.height,v.depth][side]-low
 const blocks:Block[]=[]
 for(const b of obstacles){
  if(from[fixed]-pad[fixed]>b.max[fixed]||(!rods&&from[fixed]+pad[fixed]<b.min[fixed]))continue
  const a=(b.min[axis]-from[axis])*sign,z=(b.max[axis]-from[axis])*sign
  const enter=Math.min(a,z)-pad[axis],exit=Math.max(a,z)+pad[axis]
  if(enter<=distance&&exit>=0)blocks.push({enter,exit,low:b.min[side]-pad[side],high:b.max[side]+pad[side]})
 }
 return {from,axis,side,sign,distance,low,high,blocks}
}
function inside(x:number,min:number,max:number){return x>=min&&x<=max}
function breaks(p:Plane,slack:number){
 const xs=new Set([0,p.distance]),ys=new Set([p.from[p.side]])
 if(!slack&&p.side===1&&p.distance>2*p.low)xs.add(round(Math.max(.1,p.low)))
 for(const b of p.blocks){
  for(const x of [b.enter-.001-slack,b.exit+.001+slack])if(inside(x,.1,p.distance-.1))xs.add(round(x))
  for(const y of [b.low-.001,b.high+.001])if(inside(y,p.low,p.high))ys.add(round(y))
 }
 return {stations:[...xs].sort((a,b)=>a-b),lanes:[...ys]}
}
function point(p:Plane,x:number,y:number){
 const q:XYZ=[...p.from]
 q[p.axis]=round(q[p.axis]+x*p.sign);q[p.side]=y
 return q
}
function windowAt(p:Plane,x:number,y:number){
 let lo=-Infinity,hi=Infinity
 for(const b of p.blocks){
  if(b.enter>x||b.exit<x)continue
  if(b.high<y)lo=Math.max(lo,b.high)
  else if(b.low>y)hi=Math.min(hi,b.low)
  else return
 }
 return {lo,hi}
}
function reachable(z:number,y:number,gap:{lo:number;hi:number}){
 return z>gap.lo&&z<gap.hi&&round(Math.abs(z-y))>=.1
}
// Each station is just outside a padded obstacle face. Keep one path per
// reachable lane and charge for turns so equal lengths favour fewer elbows.
function shift(p:Plane,x:number,paths:Map<number,Path>,lanes:number[]){
 const next=new Map(paths)
 for(const [y,path] of paths){
  if(x>0&&round(x-path.last)<.1)continue
  const gap=windowAt(p,x,y)
  if(!gap)continue
  for(const z of lanes){
   if(!reachable(z,y,gap))continue
   const score=path.score+Math.abs(z-y)+.1
   if(score>=(next.get(z)?.score??Infinity))continue
   const corners=path.corners.slice()
   if(x>0)corners.push(point(p,x,y))
   corners.push(point(p,x,z))
   next.set(z,{corners,last:x,score})
  }
 }
 return next
}
function sweep(p:Plane,to:XYZ,firstRise:boolean,slack=0){
 const {stations,lanes}=breaks(p,slack),start=p.from[p.side]
 let paths=new Map<number,Path>([[start,{corners:[p.from],score:0,last:0}]])
 for(const [i,x] of stations.entries()){
  // A fresh route must start horizontally.
  if(!firstRise||x!==0)paths=shift(p,x,paths,lanes)
  const end=stations[i+1]
  if(end===undefined)break
  const blocks=p.blocks.filter(b=>b.enter<=end&&b.exit>=x)
  for(const y of paths.keys())if(blocks.some(b=>y>=b.low&&y<=b.high))paths.delete(y)
  if(!paths.size)return
 }
 const path=paths.get(start)
 if(path)return path.last===p.distance?path.corners:[...path.corners,to]
}
function proposal(s:Site,doc:StudyDoc,points:XYZ[]){
 const {nextWay,nextLength}=s.v
 try{
  const changes={...spanChanges(s,points),nextWay,nextLength}
  const candidate=drawing({...doc,values:{...doc.values,...changes}})
  if(!candidate.issues.length)return changes
 }catch{
  // Invalid turns, short risers and support conflicts rule out this option.
 }
}
function assertRequest(s:Site){
 const {v}=s
 if(v.station!=='Run')throw Error('Remove end equipment before extending.')
 if(vertical(v.nextWay))throw Error('Choose a horizontal destination.')
 if(v.legCount>=limit)throw Error('This drawing supports 24 sections.')
 if(s.issues.length)throw Error(s.issues[0])
}
function* alternatives(s:Site,to:XYZ,obstacles:Obstruction[]){
 for(const rods of [false,true])yield sweep(plane(s,to,obstacles,false,rods),to,false)
 const elevation=plane(s,to,obstacles,true,false)
 yield sweep(elevation,to,!s.v.legCount)
 // A tight underpass can leave all the hangers directly under the beam.
 // Move both turns out by half a support interval and check the rods again.
 yield sweep(elevation,to,true,s.v.spacing/2)
}
// Called only on request. The shared planner handles the usual single lane.
// More complex drawings get a bounded sweep in plan, then in elevation.
export function detour(s:Site,doc:StudyDoc):Changes{
 assertRequest(s)
 const {v,end,tip}=s
 const to=advance(end,v.nextWay,v.nextLength)
 // Leave the connecting tail free but protect other pipework and outlets.
 const obstacles=[...s.objects,...s.parts.slice(0,-1).map(l=>l.bounds),...s.branches.map(b=>b.bounds)]
 for(const e of s.branchHoods)obstacles.push(e.shell,e.neck)
 // The shared single-lane search accepts at most 48 obstacles. For larger
 // scenes use it for room bounds validation, then sweep all occupied boxes.
 const bounded=obstacles.length<=48
 const route=planPassage({...v,from:end,to,obstacles:bounded?obstacles:s.objects,
  radiusM:tip.width/2000,halfHeightM:tip.height/2000,gapM:v.gap/1000})
 const simple=bounded&&route.resolved&&proposal(s,doc,route.points)
 if(simple)return simple
 for(const path of alternatives(s,to,obstacles)){
  const changes=path&&proposal(s,doc,path)
  if(changes)return changes
 }
 throw Error('No clear route within 24 spans. Change the target, clearance or height.')
}
