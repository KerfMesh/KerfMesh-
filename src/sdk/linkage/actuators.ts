import {Matrix4 as M,Vector3 as V} from 'three'
import {align,point,rotate,angle} from './constraints'
import {at,sub,gap,type Item,type Line,type Bore} from './features'
import {touches,other,type Joint} from './contacts'

export type Leg={rod:number;body:number;yoke:number;foot:V;eye:V;u:V;v:V;base:V}
export type Tripod={plate:number[];legs:Leg[];centre:V}
export type Strokes=readonly [number,number,number]
export const strokeLimit=.005 // exploratory travel, not inferred mechanical stops
const along=(d:V,ref:V)=>d.clone().multiplyScalar(d.dot(ref)<0?-1:1)
const perpendicular=(a:V,b:V)=>Math.abs(a.dot(b))<1e-5

function socket(plate:Item[],rod:Item,line:Line){
 const match=plate.flatMap(p=>p.balls).filter(ball=>gap(line,ball.p)<1e-6&&rod.balls.some(b=>
   b.p.distanceTo(ball.p)<1e-6&&Math.abs(b.r-ball.r)<.00015))
 return match.length===1?match[0].p:undefined
}

// Evidence must include a sliding rod, a cross pin, a concentric spherical
// eye and two intersecting trunnion axes at a common mounting point.
function matches(b:Bore,hole:Bore,axis:Line,v:V,foot:V){
 return perpendicular(b.d,axis.d)&&perpendicular(b.d,v)&&gap(b,foot)<=1e-6&&
  Math.abs(b.r-hole.r)<=.0001&&Math.abs(b.d.dot(hole.d))>=.99&&at(b).distanceTo(at(hole))<=3*b.r
}
function mount(items:Item[],axis:Line,foot:V,yoke:Item,v:V,excluded:Set<number>){
 const candidates:{base:V;u:V;support:number}[]=[]
 for(const hole of yoke.bores){
  if(!perpendicular(hole.d,v)||gap(hole,foot)>1e-6)continue
  for(const p of items)if(!excluded.has(p.id))for(const b of p.bores){
   if(!matches(b,hole,axis,v,foot))continue
   candidates.push({base:along(b.d,hole.d),u:hole.d,support:p.id})
  }
 }
 if(candidates.every(c=>c.support===candidates[0].support&&Math.abs(c.u.dot(candidates[0].u))>.999999))return candidates[0]
}
function leg(items:Item[],pins:Joint[],axis:Line,plate:Item[],j:Joint,rod:number){
 const eye=socket(plate,items[rod],j.axis)
 if(!eye)return
 const body=other(j,rod)
 for(const cross of pins){
  if(!touches(cross,body)||!perpendicular(j.axis.d,cross.axis.d))continue
  const yoke=other(cross,body),v=cross.axis.d
  const foot=j.axis.p.clone().addScaledVector(j.axis.d,sub(cross.axis.p,j.axis.p).dot(j.axis.d))
  if(gap(cross.axis,foot)>1e-6||foot.distanceTo(eye)<.02)continue
  const base=mount(items,axis,foot,items[yoke],v,new Set([body,rod,yoke]))
  if(base)return {rod,body,yoke,eye,foot,v,...base}
 }
}
export function tripod(items:Item[],joints:Joint[],axis:Line,centre:V,ids:number[],spinning:number[]):Tripod|undefined{
 const fixed=new Set([...ids,...spinning]),plate=ids.map(i=>items[i])
 const pins=joints.filter(j=>j.kind==='pin'&&!fixed.has(j.a)&&!fixed.has(j.b))
 const legs=pins.flatMap(j=>[j.a,j.b].map(i=>leg(items,pins,axis,plate,j,i))).filter(x=>!!x)
 if(legs.length!==3||new Set(legs.map(l=>l.support)).size!==1)return
 if(new Set(legs.flatMap(l=>[l.rod,l.body,l.yoke])).size!==9)return
 // Order by the physical mounting points, independent of occurrence order.
 const microns=(x:number)=>Math.round(x*1e6)
 legs.sort(({foot:a},{foot:b})=>microns(a.x)-microns(b.x)||microns(a.y)-microns(b.y)||microns(a.z)-microns(b.z))
 return {legs,plate:ids,centre}
}

function correction(centre:V,legs:Leg[],target:number[],move:M){
 const rows:V[]=[],errors:number[]=[]
 legs.forEach((l,i)=>{
  const eye=point(move,l.eye),delta=sub(eye,l.foot)
  errors.push(target[i]-delta.length())
  rows.push(sub(eye,centre).cross(delta.normalize()))
 })
 const [a,b,c]=rows,bc=b.clone().cross(c),det=a.dot(bc)
 if(Math.abs(det)<1e-4*a.length()*b.length()*c.length()||!det)throw Error('Actuator geometry is singular.')
 const omega=bc.multiplyScalar(errors[0]).addScaledVector(c.clone().cross(a),errors[1])
   .addScaledVector(a.clone().cross(b),errors[2]).divideScalar(det)
 return {omega,error:Math.max(...errors.map(Math.abs))}
}

/** Three distances determine a local rotation about the spherical support.
 * Solve on SO(3) in small increments and stay on the assembled branch. */
export function fitPlate({legs,centre}:Tripod,strokes:Strokes){
 if(legs.length!==3||strokes.length!==3||!strokes.every(x=>Number.isFinite(x)&&Math.abs(x)<=strokeLimit))
  throw Error('Use three actuator changes within ±5 mm.')
 const target=legs.map((l,i)=>l.eye.distanceTo(l.foot)+strokes[i])
 const move=new M()
 for(let i=0;i<12;i++){
  const {omega,error}=correction(centre,legs,target,move)
  if(error<1e-13)return {move,error}
  const step=omega.length()
  if(!(step<.25))break
  move.premultiply(rotate({p:centre,d:omega.normalize()},step))
 }
 throw Error('Actuator positions cannot close locally. Reduce the stroke.')
}

// A small imported mounting-axis discrepancy can be corrected by turning
// only the yoke around the transverse pin. The foot and eye stay fixed.
function placement(l:Leg,move:M){
 const {foot:p,eye,u,v,base}=l
 const target=point(move,eye),before=sub(eye,p).normalize(),after=sub(target,p).normalize()
 const swing=rotate({p,d:base},angle(before,after,base))
 const cross=v.clone().transformDirection(swing)
 const body=rotate({p,d:cross},angle(before.clone().transformDirection(swing),after,cross)).multiply(swing)
 const yoke=swing.clone().multiply(align(u,base,p))
 const offset=sub(target,point(body,eye))
 const rod=body.clone().premultiply(new M().makeTranslation(offset))
 const error=Math.max(point(rod,eye).distanceTo(target),point(body,p).distanceTo(p),
  point(yoke,p).distanceTo(p),before.clone().transformDirection(body).distanceTo(after)*eye.distanceTo(p))
 return {yoke,body,rod,error}
}
export function actuate(rig:Tripod,strokes:Strokes){
 const {move,error}=fitPlate(rig,strokes)
 const placements=rig.plate.map(id=>({id,move}))
 let residual=error
 for(const leg of rig.legs){
  const p=placement(leg,move)
  residual=Math.max(residual,p.error)
  placements.push({id:leg.rod,move:p.rod},{id:leg.yoke,move:p.yoke},{id:leg.body,move:p.body})
 }
 if(!(residual<1e-6))throw Error('Lower linkage failed to close.')
 return {move,residual,placements}
}
