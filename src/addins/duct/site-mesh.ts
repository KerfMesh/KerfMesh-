import {Skin,add,cross,unit,type Vec} from '../../sdk/spatial'
import {axes,span,type Hit} from '../../sdk/tracking'
import {bend,canopyMesh,connect,drawRun,type Profile} from './solid'
import {extent,type Blower} from './blower'
import type {Site} from './site-plan'

function block(m:Skin,x:number,y:number,z:number,w:number,h:number,d:number,tone=1){
 if(Math.min(w,h,d)<.0001)return
 const p=Array.from({length:8},(_,i):Vec=>[x+((i&1)-.5)*w,y+(((i>>1)&1)-.5)*h,z+((i>>2)-.5)*d])
 for(const [a,b,c,e] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]])
  m.quad(p[a],p[b],p[c],p[e],tone)
}
function frame(m:Skin,s:Site){
 const {width:w,height:h,depth:d}=s.v
 for(const i of [0,1])for(const j of [0,1]){
  block(m,w/2,i*h,j*d,w,.012,.012,.68)
  block(m,i*w,h/2,j*d,.012,h,.012,.68)
  block(m,i*w,j*h,d/2,.012,.012,d,.68)
 }
 block(m,0,.05,0,.1,.1,.1,1.4)
 block(m,w,.05,0,.1,.1,.1,1.4)
}
function table(m:Skin,s:Site){
 const {v,equipment:e}=s
 if(!e?.bench)return
 const x=s.end[0],z=(e.bench.max[2]+e.bench.min[2])/2
 const w=v.benchWidth/1000,d=v.benchDepth/1000,h=v.benchHeight/1000
 for(const i of [-1,1])for(const j of [-1,1])
  block(m,x+i*(w/2-.055),h/2,z+j*(d/2-.055),.045,h,.045,.78)
 block(m,x,.15,z,w-.09,.035,d-.09,.78)
 block(m,x,h-.025,z,w,.05,d,1.2)
 block(m,x,h+.055,z,.8*w,.11,.82*d,.5)
 for(let i=-9;i<=9;i++)block(m,x+i*w*.04,h+.13,z,.014,.04,d*.8,1.15)
}
function section(p:Profile,horizontal:Vec,lift:boolean){
 const out:Vec=lift?unit(cross(horizontal,[0,1,0])):[0,1,0]
 return {wide:(lift?p.height:p.width)/1000,high:(lift?p.width:p.height)/1000,round:p.round,out}
}
type Part=Site['parts'][number]
type Changes=Map<Vec,Part>
function corner(points:Vec[],i:number,p:Profile,horizontal:Vec,changes?:Changes){
 const a=points[i-1],end=points[i],b=points[i+1]
 // Keep the full measured taper available between bends, including short runs.
 const left=changes?.get(a),right=changes?.get(end)
 if(right&&Math.hypot(...cross(add(end,a,-1),add(b,end,-1)))<1e-10)return
 const first=left?add(a,unit(add(end,a,-1)),left.taperM):a
 const last=right?add(b,unit(add(end,b,-1)),right.taperM):b
 const lift=a[1]!==end[1]||end[1]!==b[1]
 const shape=section(p,a[1]!==end[1]?unit(add(b,end,-1)):horizontal,lift)
 const arc=bend(first,end,last,shape.wide,i===points.length-2?.8:.4)
 return {shape,arc,short:!arc.length}
}
function routePoints(s:Site,changes?:Changes){
 const points:Vec[]=[]
 // Collinear entries share a single sweep, even when the outlet completes a drop.
 const path=[...(s.fan?.points.slice(1).reverse()??[]),...s.points]
 if(s.equipment?.drop)path.push([s.end[0],s.equipment.top,s.end[2]])
 for(const b of path){
  const a=points.at(-2),p=points.at(-1)
  if(a&&p&&!changes?.has(p)&&Math.hypot(...cross(add(p,a,-1),add(b,p,-1)))<1e-10)points.pop()
  points.push(b)
 }
 return points
}
function previewTone(preview:boolean,remaining:number,standard:number){
 return preview&&remaining===0?-1:standard
}
function taperedSpans(s:Site){
 let changes:Changes|undefined
 for(const part of s.parts)if(part.taperM)(changes??=new Map()).set(part.a,part)
 return changes
}
function reducer(m:Skin,l:Part,start:Vec,axis:Vec){
 const end=add(start,axis,l.taperM)
 connect(m,section(l.fromP,axis,false),{center:start,axis},{center:end,axis},.82,section(l.p,axis,false))
 return end
}
function duct(m:Skin,s:Site,preview:boolean){
 const changes=taperedSpans(s),points=routePoints(s,changes)
 let start=points[0],horizontal:Vec=[1,0,0],short=false,p=s.p
 for(let i=1;i<points.length;i++){
  const a=points[i-1],end=points[i],lift=a[1]!==end[1],change=changes?.get(a)
  if(!lift)horizontal=unit(add(end,a,-1))
  if(change){start=reducer(m,change,start,horizontal);p=change.p}
  const turn=i+1<points.length?corner(points,i,p,horizontal,changes):undefined
  const arc=turn?.arc??[]
  const b=arc[0]?.center??end
  drawRun(m,{...section(p,horizontal,lift),a:start,b,length:span(start,b)},previewTone(preview,points.length-1-i,1))
  const tone=previewTone(preview,points.length-2-i,.87)
  for(let j=1;j<arc.length;j++)connect(m,turn!.shape,arc[j-1],arc[j],tone)
  if(turn?.short)short=true
  start=arc.at(-1)?.center??end
 }
 return short
}
function branches(m:Skin,s:Site){
 let short=false
 for(const {id,a,b,p} of s.branches){
  const e=s.branchHoods.find(h=>h.id===id),axis=unit(add(b,a,-1))
  const outlet:Vec=e?[b[0],e.top,b[2]]:b
  const turn=e?corner([a,b,outlet],1,p,axis):undefined
  const arc=turn?.arc??[],to=arc[0]?.center??b
  drawRun(m,{...section(p,axis,false),a,b:to,length:span(a,to)},.89)
  if(!turn)continue
  for(let i=1;i<arc.length;i++)connect(m,turn.shape,arc[i-1],arc[i],.87)
  const from=arc.at(-1)?.center??b
  drawRun(m,{...turn.shape,a:from,b:outlet,length:span(from,outlet)},.89)
  if(turn.short)short=true
 }
 return short
}
function supports(m:Skin,s:Site){
 const spans=s.branches.length?[...s.parts,...s.branches]:s.parts
 for(const l of spans)for(const r of l.supports){
  if(r.blockers.length)continue
  const w=l.p.width/1000+.08,h=r.dropM+l.p.height/1000
  const side:Vec=[(l.b[2]-l.a[2])/l.lengthM,0,(l.a[0]-l.b[0])/l.lengthM]
  for(const i of [-1,1]){
   const offset=i*(w/2-.014)
   block(m,r.x+side[0]*offset,s.v.height-h/2,r.z+side[2]*offset,.014,h,.014,.65)
  }
  const y=s.v.height-h-.012
  if(!side[0]||!side[2])block(m,r.x,y,r.z,side[0]?w:.03,.024,side[0]?.03:w,.7)
  else{
   const c:Vec=[r.x,y,r.z]
   drawRun(m,{a:add(c,side,-w/2),b:add(c,side,w/2),out:[0,1,0],wide:.03,high:.024,round:false,length:w},.7)
  }
 }
}
function canopyData(e:Site['branchHoods'][number]){
 const data=canopyMesh(e.hood).data,c=Math.cos(e.yaw),s=Math.sin(e.yaw)
 for(let i=0;i<data.length;i+=7){
  if(e.yaw){
   // Positions and normals need the same collar orientation.
   for(let j=i;j<=i+3;j+=3){
    const x=data[j],z=data[j+2]
    data[j]=x*c-z*s;data[j+2]=x*s+z*c
   }
  }
  for(let j=0;j<3;j++)data[i+j]+=e.origin[j]
 }
 return data
}
function assemble(body:Float32Array<ArrayBuffer>,s:Site){
 if(!s.equipment&&!s.branchHoods.length)return body
 const faces=s.branchHoods.map(canopyData)
 if(s.equipment)faces.push(canopyData(s.equipment))
 const data=new Float32Array(faces.reduce((n,f)=>n+f.length,body.length))
 let i=body.length
 data.set(body)
 for(const f of faces){data.set(f,i);i+=f.length}
 return data
}
function blowerBody(m:Skin,f:Blower){
 const {center:[x,y,z],half:r,floor,axis}=f
 const a=axis===0
 // Scroll housing, stand, port collar and upward discharge.
 const p=(angle:number,t:number):Vec=>{
  const u=Math.cos(angle)*r,v=Math.sin(angle)*r
  return [x+(a?t:u),y+v,z+(a?u:t)]
 }
 for(let i=0;i<32;i++){
  const i0=i*Math.PI/16,i1=(i+1)*Math.PI/16
  m.quad(p(i0,-r*.8),p(i1,-r*.8),p(i1,r*.8),p(i0,r*.8),.68)
  for(const t of [-r*.8,r*.8])m.triangle(p(i0,t),p(i1,t),[x+(a?t:0),y,z+(a?0:t)],.83)
 }
 const h=y-r-floor
 block(m,x,y-r,z,2*r,.05,2*r,.58)
 for(const dx of [-.86,.86])for(const dz of [-.86,.86])
  block(m,x+r*dx,floor+h/2,z+r*dz,.04,h,.04,.58)
 block(m,x,y+r,z,r*1.25,.55,r*1.25,.72)
 block(m,x,y+r+.265,z,r*1.38,.025,r*1.38,.49)
 collar(m,f)
}
function collar(m:Skin,f:Blower){
 const {center:[x,y,z],half:r,axis}=f,a=axis===0
 const t=-f.sign*r*.9
 block(m,x+(a?t:0),y,z+(a?0:t),a?r*.2:r*1.7,r*1.7,a?r*1.7:r*.2,.44)
}
export function siteMesh(s:Site,showRoom=true,proposal?:Site){
 const mesh=new Skin(),{v}=s
 if(showRoom)frame(mesh,s)
 for(const {min:a,max:b} of s.objects){
  block(mesh,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,b[0]-a[0],b[1]-a[1],b[2]-a[2],.52)
 }
 const short=duct(mesh,proposal??s,!!proposal)
 const shortDrop=branches(mesh,proposal??s)
 if(s.fan)blowerBody(mesh,s.fan)
 supports(mesh,proposal??s);table(mesh,s)
 if(!s.parts.length)block(mesh,s.end[0],s.level,s.end[2],.12,.12,.12,1.5)
 const data=assemble(mesh.finish(),proposal??s)
 const {center,radius}=extent(v,s.fan)
 return {data,center,radius,
  label:siteLabel(s,short||shortDrop,proposal),
  anchors:[[0,0,0],[v.width,0,0]] as [Vec,Vec]}
}

export function reference(marks:Vec[],hit:Hit,width:number,depth:number){
 if(hit.up<.94||!hit.point.every(Number.isFinite))throw Error('Aim at a level floor corner.')
 const next=[...marks,hit.point]
 if(next.length===1)return next
 const f=axes(next[0],next[1])
 if(Math.abs(f.width-width)>.12)throw Error('Back wall differs by over 120 mm. Check its width and mark again.')
 if(next.length===3&&span(f.local(next[2]),[0,0,depth])>.12)
  throw Error('Front left differs by over 120 mm. Check the room or restart.')
 return next
}
export function register(data:Float32Array,marks:Vec[]){
 if(marks.length!==3)return new Float32Array()
 const f=axes(marks[0],marks[1]),copy=data.slice()
 const origin=f.world([0,0,0])
 for(let i=0;i<data.length;i+=7){
  copy.set(f.world([data[i],data[i+1],data[i+2]]),i)
  copy.set(add(f.world([data[i+3],data[i+4],data[i+5]]),origin,-1),i+3)
 }
 return copy
}

// Project a measured point to the nearest plan axis, for review before placement.
export function aim(marks:Vec[],end:Vec,hit:Hit){
 const p=axes(marks[0],marks[1]).local(hit.point)
 const dx=p[0]-end[0],dz=p[2]-end[2],along=Math.abs(dx)>=Math.abs(dz)
 const nextLength=Math.round(Math.max(Math.abs(dx),Math.abs(dz))*1000)/1000
 if(nextLength<.1||nextLength>30)throw Error('Aim at least 100 mm from the endpoint.')
 return {nextWay:along?(dx>0?'Right':'Left'):(dz>0?'Front':'Back'),nextLength}
}

function siteLabel(s:Site,short:boolean,proposal?:Site){
 if(proposal)return 'Preview · '+proposal.prior+' · '+proposal.v.nextLength+' m'
 if(!s.parts.length)return 'Start marker · place the first section'
 const size=s.parts.some(l=>l.taperM)?'Outlet '+s.tip.label:s.p.label
 const taps=s.branches.length?' · '+s.branches.length+' branch'+(s.branches.length>1?'es':''):''
 return size+taps+' · '+s.length+' m'+(short?' · short bend shown square':'')
}
