import { Quaternion, Vector3, type Camera, type Mesh } from 'three'
import type { JointPose } from '../lib/motion'
import type { JointGuide } from './contracts'

export function meshCenter(mesh: Mesh) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
  return mesh.geometry.boundingBox!.getCenter(new Vector3())
}

/** Rigid transform of world-space vertices from the imported pose. */
export function jointTransform(pose: JointPose) {
  const axis = new Vector3(...pose.direction).normalize()
  const pivot = new Vector3(...pose.originM)
  if (pose.solved) return { axis, pivot, rotation: new Quaternion(...pose.solved.rotation),
    position: new Vector3(...pose.solved.translation) }
  const rotation = new Quaternion().setFromAxisAngle(axis, pose.angleRad)
  const position = pivot.clone().applyQuaternion(rotation).negate().add(pivot).addScaledVector(axis, pose.distanceM)
  return { axis, pivot, rotation, position }
}

export function poseMesh(mesh: Mesh, pose: JointPose) {
  const { axis, pivot, rotation, position } = jointTransform(pose)
  mesh.quaternion.copy(rotation)
  mesh.position.copy(position)
  // Anchor the guide near the part even if the cylinder origin is far away.
  pivot.addScaledVector(axis, meshCenter(mesh).sub(pivot).dot(axis))
  const size = mesh.geometry.boundingBox!.getSize(new Vector3()).length()
  const arm = (Math.abs(axis.x) < 0.9 ? new Vector3(1,0,0) : new Vector3(0,1,0))
  arm.addScaledVector(axis, -arm.dot(axis)).normalize().multiplyScalar(size * 0.32)
  const tip = pose.kind === 'prismatic' ? pivot.clone().addScaledVector(axis, pose.distanceM)
    : arm.applyQuaternion(rotation).add(pivot)
  return { pivot, tip }
}

/** Linked members already have an absolute transform. Only the driver needs a guide. */
export function applyPoses<T extends Mesh>(poses:readonly JointPose[],byId:Map<string,T>,
    moving:Map<T,ReturnType<typeof poseMesh>|undefined>){
  for(const pose of poses){
    const mesh=byId.get(pose.partId)
    if(!mesh?.visible)continue
    if(pose.solved&&moving.size){
      mesh.quaternion.fromArray(pose.solved.rotation)
      mesh.position.fromArray(pose.solved.translation)
      moving.set(mesh,undefined)
    }else moving.set(mesh,poseMesh(mesh,pose))
  }
}

export function projectGuide(guide: ReturnType<typeof poseMesh>, camera: Camera): JointGuide {
  function screen(v: Vector3): [number,number] {
    const p = v.clone().project(camera)
    return [(p.x + 1)/2, (1 - p.y)/2]
  }
  return { pivot: screen(guide.pivot), tip: screen(guide.tip) }
}
