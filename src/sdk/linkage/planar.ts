import {Matrix4 as M} from 'three'
import {parallel,same,sub,type Item,type Line} from './features'
import {angle,close,point,rotate,state,type MechanismPlan} from './constraints'
import {type Joint} from './contacts'

type Edge={a:number;b:number;axis:Line;joint:Joint}
export function rigidGroups(items:Item[],joints:Joint[]){
 const root=items.map(x=>x.id)
 for(const {a,b,kind} of joints)if(kind==='pattern'){
  const from=root[b],to=root[a]
  if(from!==to)root.forEach((r,i)=>{if(r===from)root[i]=to})
 }
 return root
}
function edges(joints:Joint[],groups:number[]){
 const result:Edge[]=[]
 for(const j of joints){
  const a=groups[j.a],b=groups[j.b]
  if(a===b)continue
  result.push({a,b,axis:j.axis,joint:j},{a:b,b:a,axis:j.axis,joint:j})
 }
 return result
}
type Loop={p:Edge;h:Edge;k:Edge;z:Edge;linear:boolean}
function fourth(edges:Edge[],p:Edge,h:Edge,k:Edge){
 if(same(p.axis,h.axis)||same(h.axis,k.axis))return
 const z=edges.find(e=>e.joint.kind==='pin'&&e.a===k.b&&e.b===p.b)
 if(!z||same(z.axis,k.axis)||same(z.axis,p.axis))return
 if(parallel(z.axis.d,p.axis.d))return {p,h,k,z,linear:false}
 if(Math.abs(z.axis.d.dot(p.axis.d))<1e-5&&z.joint.overlap)return {p,h,k,z,linear:true}
}
function fourBars(edges:Edge[]){
 const out:Loop[]=[]
 const from=(id:number,p:Edge)=>edges.filter(x=>x.a===id&&x.joint.kind==='pin'&&parallel(p.axis.d,x.axis.d))
 let work=0
 for(const p of edges){
  if(p.joint.kind!=='pin')continue
  for(const h of from(p.a,p))if(h.b!==p.b){
   for(const k of from(h.b,p)){
    if(++work>5000)return out
    if(k.b===p.a||k.b===p.b)continue
    const loop=fourth(edges,p,h,k)
    if(loop)out.push(loop)
   }
  }
 }
 return out
}
function follower({p,h,k,z,linear}:Loop,first:M){
 const target=point(first,h.axis.p),K=k.axis.p,H=h.axis.p,Z=z.axis.p
 if(!linear){
  const d=p.axis.d,beta=close(sub(K,Z),d,sub(target,Z),H.distanceTo(K))
  return {last:rotate({p:Z,d},beta),beta}
 }
 // Intersect the guide with the sphere traced by the coupler end.
 const d=z.axis.d,gap=sub(K,target),x=gap.dot(d),side=Math.sign(sub(K,H).dot(d))
 const square=x*x+K.distanceToSquared(H)-gap.lengthSq()
 if(square<0||!side)throw Error('Unreachable slider position')
 return {last:new M().makeTranslation(d.clone().multiplyScalar(-x+side*Math.sqrt(square))),beta:0}
}
function planarFrame(groups:number[],loop:Loop,q:number){
 const {p,h,k}=loop,out=state(groups.length),first=rotate(p.axis,q)
 const d=p.axis.d,H=h.axis.p,K=k.axis.p,target=point(first,H)
 const {last,beta}=follower(loop,first)
 const predicted=point(last,K)
 const theta=angle(sub(K,H),sub(predicted,target),d)
 const rod=new M().makeTranslation(sub(target,H)).multiply(rotate({p:H,d},theta))
 groups.forEach((g,i)=>{
  if(g===p.a)out.moves[i]=first
  if(g===h.b)out.moves[i]=rod
  if(g===k.b)out.moves[i]=last
 })
 return {moves:out.moves,error:point(rod,K).distanceTo(predicted),angles:[beta,theta]}
}
function fourBarPlan(groups:number[],loop:Loop):MechanismPlan{
 const {p,h,k}=loop
 const members=groups.flatMap((g,i)=>[p.a,h.b,k.b].includes(g)?[i]:[])
 return {driver:p.a,anchored:p.b,axis:p.axis,label:(loop.linear?'Slider crank':'Four-bar')+' · '+(p.a+1)+' on '+(p.b+1),members,
  notes:[loop.linear?'Perpendicular cylindrical guide treated as a slider.':'Parallel pivot lines. The highlighted four-bar loop is solved independently.'],
  followers:[k.b,h.b],rods:[h.b],solve:q=>planarFrame(groups,loop,q)}
}
function pairPlan(groups:number[],p:Edge,slide:boolean):MechanismPlan{
 const {a,b,axis,joint}=p
 const members=groups.flatMap((g,i)=>g===a?[i]:[])
 const kind=joint.kind==='ball'?'Ball · Y slice':slide?'Slider':'Hinge'
 const notes=['Single joint study. Other independent bodies held. Multiple matching hole axes are treated as rigid mounts.']
 if(!joint.overlap)notes.push('Separated coaxial bores. Confirm a connecting pin exists.')
 if(slide)notes.push('Travel shown within one bore diameter either side. No end stops inferred.')
 if(joint.kind==='ball')notes.push('One rotation about world Y through the sphere centre. Other freedoms held.')
 return {driver:a,anchored:b,axis,members,label:kind+' · '+(a+1)+' on '+(b+1),notes,slide,followers:[],rods:[],
  solve(q){
   const out=state(groups.length)
   out.put(members,slide?new M().makeTranslation(axis.d.clone().multiplyScalar(q)):rotate(axis,q))
   return {moves:out.moves,angles:[],error:0}
  },travel:2*joint.radius}
}
export function planar(items:Item[],joints:Joint[]){
 const groups=rigidGroups(items,joints),all=edges(joints,groups)
 const ranked=all.sort((a,b)=>Number(b.joint.overlap)-Number(a.joint.overlap)||b.joint.radius-a.joint.radius)
 const loops=fourBars(ranked).slice(0,64).map(l=>fourBarPlan(groups,l))
 const singles=ranked.slice(0,256).flatMap(e=>e.joint.kind==='pin'?[pairPlan(groups,e,false),pairPlan(groups,e,true)]:[pairPlan(groups,e,false)])
 return [...loops,...singles]
}
