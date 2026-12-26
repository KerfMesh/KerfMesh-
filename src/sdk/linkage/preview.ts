import {Quaternion,Vector3} from 'three'
import {checkedMotion,jointPoses,type Axis,type MotionStudy,type JointPose} from '../../lib/motion'
import type {Sweep} from './sweep'
import {location} from './drive'

export function driveAxis(s:Sweep):Axis|undefined {
  return (['X','Y','Z'] as const).find((_,i)=>Math.abs(s.axis[i])>0.999999)
}

// Both display adapters sample the same absolute transforms, always from rest.
export function sampleTransforms(s:Sweep,q:number,visit:(id:number,r:Quaternion,p:Vector3)=>void){
  const {i,t}=location(s,q)
  const rotation=new Quaternion(),position=new Vector3(),rot=new Quaternion(),pos=new Vector3()
  if(s.exact&&s.geometry){
    const {moves}=s.exact(q)
    const apply=(id:number)=>visit(id,rotation.setFromRotationMatrix(moves[id]),position.setFromMatrixPosition(moves[id]))
    s.members.forEach(apply)
    const {legs,plate}=s.geometry.rig
    plate.forEach(apply)
    for(const leg of legs){apply(leg.yoke);apply(leg.body);apply(leg.rod)}
    return
  }
  s.members.forEach((id,j)=>{
    const a=i*s.stride+7*j,b=a+s.stride
    position.fromArray(s.transforms,a+4).lerp(pos.fromArray(s.transforms,b+4),t)
    rotation.fromArray(s.transforms,a).slerp(rot.fromArray(s.transforms,b),t)
    visit(id,rotation,position)
  })
  for(const p of s.fixed??[])visit(p.id,rotation.fromArray(p.rotation),position.fromArray(p.position))
}

export function alignment(s:Sweep,frame:MotionStudy['frame']){
  const axis=new Vector3(...s.axis)
  const dot=axis.dot(new Vector3(...frame.direction))
  if(Math.abs(dot)<.999999)return 0
  if(frame.reference==='Cylinder'){
    const gap=new Vector3(...frame.originM).sub(new Vector3(...s.origin)).cross(axis).length()
    if(gap>.00005)return 0
  }
  return Math.sign(dot)
}

function phase(s:Sweep,angle:number){
  if(s.cycle)return ((angle%s.high)+s.high)%s.high
  if(angle<s.low-1e-9||angle>s.high+1e-9)
    throw Error('Outside solved travel. Reset or choose a smaller angle.')
  return angle
}

function rigid(pose:JointPose,ids:ReadonlySet<string>,reason:string){
  const poses=[pose,...[...ids].filter(id=>id!==pose.partId).map(partId=>({...pose,partId}))]
  return {poses,caption:reason+'Whole assembly · '+poses.length+' visible parts move together.'}
}

/** An axial drive closes the mechanism. A world tilt repositions the assembly
 * about one common pivot, including the support. Never invent a joint from proximity. */
export function assemblyPreview(input:MotionStudy,ids:ReadonlySet<string>,order:readonly string[],s?:Sweep){
  const study=checkedMotion(input,ids)
  if(!study.coupling)throw Error('Choose an assembly coupling.')
  const pose=jointPoses({...study,coupling:undefined,strokesM:undefined},ids)[0]
  if(study.coupling==='assembly'||study.kind==='prismatic')return rigid(pose,ids,'')
  if(!s||order[s.driver]!==pose.partId)throw Error('No linked drive. Choose Whole assembly to move together.')
  const sign=alignment(s,study.frame)
  if(!sign)return rigid(pose,ids,'Off axis. '+(driveAxis(s)?'Use '+driveAxis(s)+' for linked motion. ':''))
  const q=phase(s,sign*pose.angleRad)
  const poses:JointPose[]=[]
  sampleTransforms(s,q,(id,rotation,position)=>{
    const partId=order[id]
    if(!ids.has(partId))return
    const value:JointPose={kind:'revolute',angleRad:pose.angleRad,distanceM:0,partId,
      direction:pose.direction,originM:s.origin,solved:{rotation:rotation.toArray(),translation:position.toArray()}}
    if(id===s.driver)poses.unshift(value)
    else poses.push(value)
  })
  if(poses[0]?.partId!==pose.partId)throw Error('Missing drive occurrence.')
  const count=s.members.filter(i=>ids.has(order[i])).length
  return {poses,caption:s.label+' · '+count+' moving · '+(ids.size-count)+' held'}
}
