import {Skin,add,cross,dot,unit,type Vec} from '../../sdk/spatial'
import {span,type Hit} from '../../sdk/tracking'
import {alignment} from './transition'
import {canopy,type Canopy} from './hood'
import {crossSection} from './section'
import {run,type V} from './model'
import type {StudyDoc} from '../../sdk/studies'

export type Mark={point:Vec;normal:Vec;kind:'Wall'|'Ceiling'}
export type Profile=ReturnType<typeof crossSection>
export type Run3={a:Vec;b:Vec;out:Vec;wide:number;high:number;round:boolean;length:number}
export function surface(h:Hit):Mark{
 if(!h.normal||!h.point.every(Number.isFinite))throw Error('Wait for a tracked surface.')
 const n=unit(h.normal)
 if(n[1]<-.94)return {point:[...h.point],normal:[0,-1,0],kind:'Ceiling'}
 if(Math.abs(n[1])<.18)return {point:[...h.point],normal:unit([n[0],0,n[2]]),kind:'Wall'}
 throw Error('Aim at a vertical wall or the underside of a ceiling.')
}
function normalSizes(first:Mark,p:Profile){
 return first.kind==='Wall'?{high:p.width/1000,wide:p.height/1000}:{high:p.height/1000,wide:p.width/1000}
}
// Surface-normal half size plus the specified clear gap. Keep both ends on the same plane.
export function mounted(first:Mark,last:Mark,p:Profile,gapMm:number):Run3{
 const out=first.normal,delta=add(last.point,first.point,-1)
 const depth=dot(delta,out)
 if(first.kind!==last.kind||dot(out,last.normal)<.97||Math.abs(depth)>.06)
  throw Error('Use two marks on the same flat surface.')
 const length=span(add(last.point,out,-depth),first.point)
 if(!Number.isFinite(length)||length<.1||length>15)throw Error('Mark 0.1 to 15 m along the surface.')
 if(!Number.isFinite(gapMm)||gapMm<0||gapMm>500)throw Error('Check the surface gap.')
 const {high,wide}=normalSizes(first,p)
 const a=add(first.point,out,high/2+gapMm/1000),b=add(a,add(delta,out,-depth))
 return {a,b,wide,high,out,round:p.round,length}
}
type Ring={center:Vec;axis:Vec}
type Size=Pick<Run3,'wide'|'high'|'round'|'out'>
function ring(r:Size,station:Ring){
 const u=unit(cross(r.out,station.axis)),v=r.out
 const count=r.round?48:4
 return Array.from({length:count},(_,i)=>{
  const angle=(i+(r.round?0:.5))*2*Math.PI/count
  const nx=Math.cos(angle),ny=Math.sin(angle)
  const sx=r.round?nx:Math.sign(nx),sy=r.round?ny:Math.sign(ny)
  const point=add(add(station.center,u,r.wide*sx/2),v,r.high*sy/2)
  return {point,normal:add(add([0,0,0],u,nx),v,ny)}
 })
}
export function connect(mesh:Skin,r:Size,first:Ring,last:Ring,tone:number,exit:Size=r){
 const a=ring(r,first),b=ring(exit,last)
 for(let i=0;i<a.length;i++){
  const j=(i+1)%a.length
  // Use face normals on tapered walls. Cylindrical normals would hide the slope.
  if(r.round&&r===exit){
   mesh.triangle(a[i].point,a[j].point,b[j].point,tone,[a[i].normal,a[j].normal,b[j].normal])
   mesh.triangle(a[i].point,b[j].point,b[i].point,tone,[a[i].normal,b[j].normal,b[i].normal])
  }else mesh.quad(a[i].point,a[j].point,b[j].point,b[i].point,tone)
 }
}
export function drawRun(mesh:Skin,r:Run3,tone=1){
 const axis=unit(add(r.b,r.a,-1))
 connect(mesh,r,{center:r.a,axis},{center:r.b,axis},tone)
}
// Nominal quarter turns. Do not change centreline estimates or claim a fabrication radius.
export function bend(a:Vec,p:Vec,b:Vec,width:number,endFraction=.4):Ring[]{
 const radius=Math.min(width*1.25,span(a,p)*.4,span(p,b)*endFraction)
 if(radius<=width/2)return []
 const u=unit(add(p,a,-1)),v=unit(add(b,p,-1))
 if(Math.abs(dot(u,v))>.0001)return []
 const center=add(add(p,u,-radius),v,radius)
 return Array.from({length:13},(_,i)=>{
  const c=Math.cos(i*Math.PI/24),s=Math.sin(i*Math.PI/24)
  return {center:add(add(center,u,radius*s),v,-radius*c),axis:add(add([0,0,0],u,c),v,s)}
 })
}
export function path(mesh:Skin,points:Vec[],p:Profile,finalFraction=.4){
 const shape:Size={wide:p.width/1000,high:p.height/1000,round:p.round,out:[0,1,0]}
 let prev=points[0],short=false
 for(let i=1;i<points.length;i++){
  const end=i===points.length-1
  const arc=end?[]:bend(points[i-1],points[i],points[i+1],shape.wide,i===points.length-2?finalFraction:.4)
  if(!end&&!arc.length&&Math.abs(dot(unit(add(points[i],prev,-1)),unit(add(points[i+1],points[i],-1))))<.5)short=true
  const b=arc[0]?.center??points[i]
  drawRun(mesh,{...shape,a:prev,b,length:span(prev,b)})
  for(let j=1;j<arc.length;j++)connect(mesh,shape,arc[j-1],arc[j],.88)
  prev=arc.at(-1)?.center??b
 }
 return short
}
function drops(mesh:Skin,r:ReturnType<typeof run>){
 for(const h of r.supports){
  if(h.dropM<.001||h.blockers.length)continue
  const a:Vec=[h.x,r.v.height-h.dropM,h.z],b:Vec=[h.x,r.v.height,h.z]
  drawRun(mesh,{a,b,out:[0,0,1],wide:.015,high:.015,round:false,length:h.dropM},.8)
 }
}
function corners(x:number,y:number,z:number,w:number,d:number):Vec[]{
 return [[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d]]
}
function outline(r:Canopy):Vec[]{
 if(!r.cut)return []
 const {x,y,w,d,type}=r.cut
 const u=(x+r.side)/1000,v=(y+r.back)/1000,h=r.h/1000
 if(type==='Rectangle')return corners(u,h,v,w/1000,d/1000)
 const radius=w/2000
 return Array.from({length:64},(_,i)=>{
  const angle=Math.PI*i/32
  return [u+radius*(1+Math.cos(angle)),h,v+radius*(1+Math.sin(angle))]
 })
}
export function canopyMesh(r:Canopy){
 const mesh=new Skin()
 const rim=corners(0,0,0,r.l/1000,r.d/1000)
 const top=corners(r.side/1000,r.h/1000,r.back/1000,r.top/1000,r.depth/1000)
 for(let i=0;i<4;i++){
  const j=(i+1)%4
  mesh.quad(rim[i],top[i],top[j],rim[j],i%2?.92:1)
 }
 mesh.horizontal(top,outline(r))
 return {data:mesh.finish(),center:[r.l/2000,r.h/2000,r.d/2000] as Vec,
  radius:Math.hypot(r.l,r.d,r.h)/2000,label:'Open underside · '+r.l+' × '+r.d+' × '+r.h+' mm'}
}
export function fittingMesh(v:V){
 const f=alignment(v),m=new Skin()
 const w=v.inWidth/1000,d=v.inDepth/1000,h=v.axial/1000
 const x=f.left/1000,z=f.back/1000,u=v.outWidth/1000,t=v.outDepth/1000
 const a=corners(0,0,0,w,d),b=corners(x,h,z,u,t)
 for(let i=0;i<4;i++){
  const j=(i+1)%4
  m.quad(a[i],b[i],b[j],a[j],i%2?.93:1)
 }
 const low:Vec=[Math.min(0,x),0,Math.min(0,z)],high:Vec=[Math.max(w,x+u),h,Math.max(d,z+t)]
 return {data:m.finish(),radius:span(low,high)/2,center:add([0,0,0],add(low,high),.5),
  label:'Transition · inlet below · '+v.axial+' mm axial length'}
}
export function scene(doc:StudyDoc){
 const v=doc.values as V
 if(v.task==='Transition')return fittingMesh(v)
 if(v.task==='Hood sheets')return canopyMesh(canopy(v))
 const mesh=new Skin(),p=crossSection(v)
 const straight:Vec[]=[[0,0,0],[v.straightLength,0,0]]
 const route=v.task==='By length'?undefined:run(doc)
 const points=route?.route.points??straight
 const short=path(mesh,points,p)
 if(route?.supportsClear)drops(mesh,route)
 const bounds=route?.supportsClear?[...points,[points[0][0],v.height,points[0][2]]]:points
 const min=([0,1,2].map(i=>Math.min(...bounds.map(a=>a[i])))) as Vec
 const max=([0,1,2].map(i=>Math.max(...bounds.map(a=>a[i])))) as Vec
 const center=add([0,0,0],add(min,max),.5),radius=(span(min,max)+Math.max(p.width,p.height)/1000)/2
 const note=short?'Short span · elbow omitted':route?'Illustrative bends and support positions':'Straight section'
 return {data:mesh.finish(),center,radius,label:v.profile+' · '+p.label+' · '+note}
}
