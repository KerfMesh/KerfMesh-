import {actuate,tripod,type Tripod,type Strokes} from './actuators'
import {Matrix4 as M,Vector3 as V} from 'three'
import {type Item,type Line,at,distance,gap,parallel,radial,same,sub} from './features'
import {type Joint,other,touches} from './contacts'
import {align,angle,close,point,project,rotate,state,type MechanismPlan,type Frame} from './constraints'

// A swashplate is a family of intersecting-axis mechanisms. Recognition
// requires redundant geometric evidence, never a part index or a label.
function members(items:Item[],i:number){
 const groups=items[i].part.groups??[]
 const last=groups.at(-1)
 if(!last||groups.length<2)return [i]
 return items.filter(x=>x.part.groups?.some(g=>g.id===last.id)).map(x=>x.id)
}
function pins(x:Item,y:Item){
 return x.bores.filter(a=>y.bores.some(b=>same(a,b)&&distance(b,at(a))<(a.hi-a.lo)/2+4*Math.max(a.r,b.r)))
}
function scissor(items:Item[],joints:Joint[],ring:number){
 const seats=members(items,ring)
 const balls=joints.filter(j=>j.kind==='ball'&&seats.includes(j.a)!==seats.includes(j.b))
 for(const ball of balls){
  const wrist=items[seats.includes(ball.a)?ball.b:ball.a]
  for(const arm of items){
   if(arm.id===wrist.id||seats.includes(arm.id))continue
   for(const e of pins(arm,wrist)){
    const pivot=joints.find(j=>j.kind==='pin'&&touches(j,arm.id)&&parallel(j.axis.d,e.d)&&!same(j.axis,e))
    if(pivot)return {wrist,arm,clamp:items[other(pivot,arm.id)],e,a:pivot.axis,b:ball.axis.p,seats}
   }
  }
 }
}
type Scissor=NonNullable<ReturnType<typeof scissor>>
function driver(items:Item[],s:Scissor){
 const list=items.flatMap(x=>x.id===s.clamp.id?[]:x.bores.map(b=>({x,b})))
 return list.filter(({b})=>s.clamp.bores.some(y=>same(b,y)&&Math.abs(b.d.dot(s.e.d))<.001))
  .sort((a,b)=>b.b.hi-b.b.lo-(a.b.hi-a.b.lo))[0]
}
function crossPin(x:Item,p:V,r:number){
 return x.bores.find(b=>gap(b,p)<.00005&&distance(b,p)<4*r&&Math.abs(b.r-r)<.0001)
}
function attachment(items:Item[],end:Joint,rod:number){
 const eye=items[other(end,rod)],p=end.axis.p
 const hole=eye.bores.find(x=>gap(x,p)<.00005)
 if(!hole)return
 const mounts=items.filter(x=>x!==eye&&x.id!==rod&&crossPin(x,p,hole.r))
 if(mounts.length!==1)return
 const mount=mounts[0],axis=crossPin(mount,p,hole.r)!.d.clone()
 if(axis.dot(hole.d)<0)axis.negate()
 return {eye:eye.id,p,mount:mount.id,offset:align(hole.d,axis,p),error:axis.angleTo(hole.d)}
}
type End=NonNullable<ReturnType<typeof attachment>>
function rodLoop(items:Item[],joints:Joint[],s:Scissor,rod:number,axis:Line){
 const ends=joints.filter(j=>j.kind==='ball'&&touches(j,rod))
 if(ends.length!==2)return
 const [a,b]=ends.map(j=>attachment(items,j,rod))
 if(!a||!b)return
 const [lower,upper]=s.seats.includes(a.mount)?[a,b]:[b,a]
 if(!s.seats.includes(lower.mount)||s.seats.includes(upper.mount))return
 const grip=members(items,upper.mount)
 const seat=joints.find(j=>j.kind==='ball'&&grip.includes(j.a)!==grip.includes(j.b))
 if(!seat)return
 const p=seat.axis.p,d=radial(sub(p,axis.p),axis.d).normalize()
 const hub=members(items,grip.includes(seat.a)?seat.b:seat.a)
 if(!items.some(x=>hub.includes(x.id)&&x.bores.some(c=>same(c,axis))))return
 return {lower,upper,grip,hub,rod,p,d}
}
type Loop=NonNullable<ReturnType<typeof rodLoop>>
function follower(out:ReturnType<typeof state>,shaft:M,inv:M,ring:M,l:Loop){
 const h=l.upper.p,k=l.lower.p,target=point(inv,point(ring,k))
 const q=close(sub(h,l.p),l.d,sub(target,l.p),h.distanceTo(k))
 const turn=rotate(l,q),top=point(turn,h),g=shaft.clone().multiply(turn)
 out.put(l.grip,g)
 out.moves[l.upper.eye]=g.clone().multiply(l.upper.offset)
 out.moves[l.lower.eye]=ring.clone().multiply(l.lower.offset)
 const move=shaft.clone().multiply(align(sub(h,k),sub(top,target),k,target))
 out.moves[l.rod]=move
 const error=(end:End)=>point(move,end.p).distanceTo(point(out.moves[end.eye],end.p))
 return {q,error:Math.max(error(l.lower),error(l.upper))}
}
function solve(n:number,axis:Line,plate:Line,s:Scissor,loops:Loop[],rotors:number[],q:number,offset=new M()){
 const out=state(n),shaft=rotate(axis,q),inv=shaft.clone().invert()
 const v=sub(s.b,plate.p),d=s.e.d,normal=d.clone().transformDirection(shaft)
 const tilted={p:plate.p,d:plate.d.clone().transformDirection(offset)}
 const shifted=sub(point(offset,s.b),plate.p)
 const phase=project(shifted,tilted.d,normal,v.dot(d),q)
 const ring=rotate(tilted,phase).multiply(offset)
 out.put(rotors,shaft);out.put(s.seats,ring)
 const a=s.a.p,e=at(s.e),target=point(inv,point(ring,s.b))
 const elbow=close(sub(e,a),d,sub(target,a),s.b.distanceTo(e))
 const lever=rotate({p:a,d},elbow),tip=point(lever,e)
 const wrist=angle(sub(s.b,e),sub(target,tip),d)
 out.moves[s.arm.id]=shaft.clone().multiply(lever)
 const lower=new M().makeTranslation(sub(tip,e)).multiply(rotate({p:e,d},wrist))
 out.moves[s.wrist.id]=shaft.clone().multiply(lower)
 const r=loops.map(l=>follower(out,shaft,inv,ring,l))
 return {moves:out.moves,angles:r.map(x=>x.q),error:Math.max(point(lower,s.b).distanceTo(target),...r.map(x=>x.error))}
}
function controlled(base:MechanismPlan,rig:Tripod,plate:Line,compute:(q:number,m:M)=>Frame):MechanismPlan{
 const rods=rig.legs.map(l=>l.rod),lengths=rig.legs.map(l=>l.foot.distanceTo(l.eye))
 const corrections=rig.legs.filter(l=>l.u.angleTo(l.base)>.001)
 const notes=base.notes.slice(1)
 notes.unshift('Fixed spherical centre. Three prescribed strokes are held during each shaft sweep. No hydraulic pressure or travel stops modelled.')
 if(corrections.length)notes.push(corrections.length+' yoke axes realigned in preview only (max '+
  (Math.max(...corrections.map(l=>l.u.angleTo(l.base)))*180/Math.PI).toFixed(2)+'°).')
 function adjust(strokes:Strokes):MechanismPlan{
  const {move,residual,placements}=actuate(rig,strokes)
  const tilt=base.axis.d.angleTo(plate.d.clone().transformDirection(move))*180/Math.PI
  const label='Swashplate · '+tilt.toFixed(2)+'° · '+base.rods.length+' links'
  return {...base,label,notes,adjust,controls:{rods,lengths,tilt,strokes,residual},
   fixed:placements,solve:q=>compute(q,move)}
 }
 return adjust([0,0,0])
}
function fit(items:Item[],joints:Joint[],ring:number,plate:Line,anchor:number):MechanismPlan|undefined{
 const s=scissor(items,joints,ring)
 if(!s)return
 const motor=driver(items,s)
 if(!motor)return
 const axis=motor.b
 const centre=items[anchor].balls.find(x=>gap(plate,x.p)<.00005&&gap(axis,x.p)<.00005)
 if(!centre||Math.abs(plate.d.dot(axis.d))<.7)return
 const pivot={p:centre.p,d:plate.d.clone().multiplyScalar(Math.sign(plate.d.dot(axis.d)))}
 const loops=items.map(x=>rodLoop(items,joints,s,x.id,axis)).filter((l):l is Loop=>!!l)
 if(loops.length<2)return
 const clamps=items.filter(x=>x.bores.some(c=>same(c,axis)&&s.clamp.bores.some(y=>same(y,c)&&Math.abs(y.r-c.r)<.00001)))
 const rotors=[...new Set([motor.x.id,s.clamp.id,...loops.flatMap(l=>l.hub),...clamps.filter(c=>pins(c,s.clamp).length>=2).map(x=>x.id)])]
 const ids=[...rotors,...s.seats,s.wrist.id,s.arm.id,...loops.flatMap(l=>[...l.grip,l.rod,l.lower.eye,l.upper.eye])]
 if(new Set(ids).size!==ids.length||ids.includes(anchor))return
 const tilt=axis.d.angleTo(pivot.d)*180/Math.PI
 const offsets=loops.flatMap(l=>[l.lower,l.upper]).filter(x=>x.error>.001)
 const notes=['Lower controls held at the imported pose. Rigid hub and grip subassemblies. Free rod roll uses the shortest tilt.']
 if(offsets.length)notes.push(offsets.length+' insert bores aligned in preview only (max '+(Math.max(...offsets.map(x=>x.error))*180/Math.PI).toFixed(2)+'°).')
 const base:MechanismPlan={driver:motor.x.id,axis,members:ids,followers:loops.map(l=>l.upper.mount),rods:loops.map(l=>l.rod),
  label:'Swashplate · '+tilt.toFixed(2)+'° · '+loops.length+' links',anchored:anchor,notes,
  solve:q=>solve(items.length,axis,pivot,s,loops,rotors,q)}
 const rig=tripod(items,joints,axis,pivot.p,members(items,anchor),ids)
 return withControls(base,rig,pivot,(q,m)=>solve(items.length,axis,pivot,s,loops,rotors,q,m))
}
function withControls(base:MechanismPlan,rig:Tripod|undefined,pivot:Line,compute:(q:number,m:M)=>Frame){
 if(!rig)return base
 try{return controlled(base,rig,pivot,compute)}
 catch{return base}
}
export function inclined(items:Item[],joints:Joint[]){
 const rings=joints.filter(j=>j.kind==='pin').sort((a,b)=>b.radius-a.radius)
 for(const j of rings){
  if(!items[j.a].balls.length&&!items[j.b].balls.length)continue
  for(const anchor of [j.a,j.b]){
   if(!items[anchor].balls.some(b=>gap(j.axis,b.p)<.00005))continue
   const plan=fit(items,joints,other(j,anchor),j.axis,anchor)
   if(plan)return plan
  }
 }
}
