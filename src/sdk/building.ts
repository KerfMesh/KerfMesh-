import {floorPlan,wallRuns} from './floor'
import {readSpace,type SpaceFile} from './room-exchange'
export type Placement={x:number;z:number;level:number;turn:number;space:SpaceFile}
type P=[number,number]
type Rect={x:number;z:number;w:number;d:number}
type Segment={a:P;b:P}
const eps=1e-7
/** Coordinates are local to the upper left of the rotated bounding box. */
export function world(p:Placement,u:number,v:number):P{
 const {x,z,space:{plan:{width:w,depth:d}}}=p
 switch(p.turn){
  case 0:return [x+u,z+v]
  case 90:return [x+d-v,z+u]
  case 180:return [x+w-u,z+d-v]
  case 270:return [x+v,z+w-u]
  default:throw Error('Rotation must be a quarter turn.')
 }
}
export function footprintAt(p:Placement){
 const {width:w,depth:d}=p.space.plan
 return p.turn%180?{x:p.x,z:p.z,w:d,d:w}:{x:p.x,z:p.z,w,d}
}
function rectangle(p:Placement,x:number,z:number,w:number,d:number):Rect{
 const a=world(p,x,z),b=world(p,x+w,z+d)
 return {x:Math.min(a[0],b[0]),z:Math.min(a[1],b[1]),w:Math.abs(a[0]-b[0]),d:Math.abs(a[1]-b[1])}
}
function overlaps(r:Rect,s:Rect){
 return Math.min(r.x+r.w,s.x+s.w)-Math.max(r.x,s.x)>eps&&Math.min(r.z+r.d,s.z+s.d)-Math.max(r.z,s.z)>eps
}
function common(u:Segment,v:Segment){
 const i=Math.abs(u.a[0]-u.b[0])<eps?0:1,j=1-i
 if(Math.abs(u.a[i]-v.a[i])>eps||Math.abs(u.a[i]-v.b[i])>eps)return 0
 const lo=Math.max(Math.min(u.a[j],u.b[j]),Math.min(v.a[j],v.b[j]))
 const hi=Math.min(Math.max(u.a[j],u.b[j]),Math.max(v.a[j],v.b[j]))
 return hi-lo>eps?hi-lo:0
}
function placement(raw:Placement){
 const {x,z,level,turn}=raw
 if(![x,z].every(n=>Number.isFinite(n)&&Math.abs(n)<=100)||!Number.isInteger(level)||level<0||level>3)
  throw Error('Unsupported room location or level.')
 const space=readSpace(JSON.stringify(raw.space))
 const p={x,z,level,turn,space}
 const {plan:r,openings=[],obstacles,id}=space
 const {slabs,floor,perimeter}=floorPlan(r)
 const walls=wallRuns(r).map(([x,z,u,v])=>({a:world(p,x,z),b:world(p,u,v)}))
 const portals=openings.map(o=>{
  const at=(offset:number)=>o.face==='Back'?world(p,offset,0):world(p,0,offset)
  return {...o,a:at(o.start),b:at(o.start+o.width)}
 })
 const interiorM2=perimeter*r.height-openings.reduce((sum,a)=>sum+a.width*a.height,0)
 const items=obstacles.map(({min,max,id})=>({id,...rectangle(p,min[0],min[2],max[0]-min[0],max[2]-min[2]),bottom:min[1],top:max[1]}))
 return {id,level,turn,space,slabs:slabs.map(s=>rectangle(p,...s)),bounds:footprintAt(p),walls,portals,items,floor,perimeter,interiorM2}
}
export type PlacedRoom=ReturnType<typeof placement>
function connection(a:PlacedRoom,b:PlacedRoom){
 if(a.level!==b.level)return
 if(a.slabs.some(s=>b.slabs.some(t=>overlaps(s,t))))throw Error('Rooms overlap on level '+(a.level+1)+'. Move one room first.')
 let length=0
 for(const u of a.walls)for(const v of b.walls)length+=common(u,v)
 if(!length)return
 const aligned=a.portals.some(p=>p.kind==='Door'&&b.portals.some(q=>q.kind==='Door'&&
  Math.abs(p.width-q.width)<eps&&Math.abs(p.height-q.height)<eps&&Math.abs(common(p,q)-p.width)<eps))
 const facing=(u:PlacedRoom,v:PlacedRoom)=>u.portals.some(p=>v.walls.some(w=>common(p,w)>0))
 const clash=(facing(a,b)||facing(b,a))&&!aligned
 return {a:a.id,b:b.id,level:a.level,length,aligned,clash}
}
type Edge=NonNullable<ReturnType<typeof connection>>
function storey(rooms:PlacedRoom[],level:number,edges:Edge[],base:number){
 const list=rooms.filter(p=>p.level===level),height=Math.max(0,...list.map(p=>p.space.plan.height))
 if(!height)throw Error('Keep at least one room on each lower level.')
 const shared=edges.filter(e=>e.level===level).reduce((s,e)=>s+e.length,0)
 const perimeter=list.reduce((s,p)=>s+p.perimeter,0)
 const floor=list.reduce((s,p)=>s+p.floor,0)
 const paint=list.reduce((s,p)=>s+p.interiorM2,0)
 return {level,base,height,shared,exterior:perimeter-2*shared,walls:perimeter-shared,floor,paint}
}
/** Adjacency uses exact wall contact within 0.1 µm. No structural load path is implied. */
export function assemble(input:Placement[]){
 if(!Array.isArray(input)||!input.length||input.length>24)throw Error('Use 1–24 rooms per building.')
 const rooms=input.map(placement)
 if(new Set(rooms.map(p=>p.id)).size!==rooms.length)throw Error('Each room must have a distinct source.')
 const edges:Edge[]=[]
 for(const [i,a] of rooms.entries())for(const b of rooms.slice(i+1)){
  const edge=connection(a,b)
  if(edge)edges.push(edge)
 }
 const top=Math.max(...rooms.map(p=>p.level))
 const levels:ReturnType<typeof storey>[]=[]
 let base=0
 for(let i=0;i<=top;i++){
  const level=storey(rooms,i,edges,base)
  levels.push(level)
  base+=level.height
 }
 const sum=(key:keyof typeof levels[number])=>levels.reduce((s,l)=>s+l[key],0)
 return {rooms,edges,levels,area:sum('floor'),internalFaces:sum('paint'),wallLength:sum('walls'),
  sharedLength:sum('shared'),outerLength:sum('exterior'),height:base}
}
export type Building=ReturnType<typeof assemble>
/** Horizontal X and vertical Y at a fixed world Z. Half-open intervals assign boundaries once. */
export function sectionAt(model:Building,z:number){
 if(!Number.isFinite(z))throw Error('Invalid section plane.')
 return model.rooms.flatMap(room=>{
  const base=model.levels[room.level].base
  return room.slabs.filter(s=>z>=s.z&&z<s.z+s.d)
    .map(s=>({id:room.id,x:s.x,width:s.w,base,height:room.space.plan.height}))
 })
}
