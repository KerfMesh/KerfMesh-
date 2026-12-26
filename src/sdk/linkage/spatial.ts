import {Matrix4 as M,Vector3 as V} from 'three'
import {at,sub,type Line,type Bore} from './features'
import {align,angle,close,point,project,rotate,state} from './constraints'
import type {Tripod} from './actuators'

type End={eye:number;p:V;mount:number;offset:M;error:number}
type Loop=Line&{lower:End;upper:End;grip:number[];hub:number[];rod:number}
type Scissor={a:Line;b:V;e:Bore;arm:{id:number};wrist:{id:number};seats:number[]}
export type Rotor={n:number;axis:Line;plate:Line;s:Scissor;loops:Loop[];rotors:number[]}
export type Geometry={rotor:Rotor;rig:Tripod}

// Worker messages contain only the contact frames, occurrence indices and offsets.
// Restore the math types after structured clone, without mutating cached data.
export function restoreGeometry({rotor,rig}:Geometry):Geometry{
 const vec=(v:V)=>new V(v.x,v.y,v.z)
 const line=<T extends Line>(l:T)=>({...l,p:vec(l.p),d:vec(l.d)})
 const end=(e:End)=>({...e,p:vec(e.p),offset:new M().fromArray(e.offset.elements)})
 const legs=rig.legs.map(l=>({...l,foot:vec(l.foot),eye:vec(l.eye),u:vec(l.u),v:vec(l.v),base:vec(l.base)}))
 const {s,axis,plate}=rotor
 return {rig:{...rig,legs,centre:vec(rig.centre)},rotor:{...rotor,axis:line(axis),plate:line(plate),
  s:{...s,a:line(s.a),b:vec(s.b),e:line(s.e)},
  loops:rotor.loops.map(l=>({...line(l),lower:end(l.lower),upper:end(l.upper)}))}}
}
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
export function pose({n,axis,plate,s,loops,rotors}:Rotor,q:number,offset=new M()){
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
