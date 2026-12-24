import R from '@dimforge/rapier3d-compat'
import { validate,lockResult,localInertia,type Study,type Vec,type Result,type Frame } from './dynamics'
const vector=([x,y,z]:Vec)=>({x,y,z})
let ready:Promise<void>|undefined
export async function solve(s:Study):Promise<Result>{
  s=structuredClone(s)
  validate(s)
  await (ready??=R.init())
  const world=new R.World(vector(s.gravity))
  try {
    world.timestep=1/s.hz
    world.numSolverIterations=10
    const base=world.createRigidBody(R.RigidBodyDesc.fixed())
    const mode=s.mode??'dynamic'
    const desc=mode==='fixed'?R.RigidBodyDesc.fixed():mode==='driven'?
      R.RigidBodyDesc.kinematicVelocityBased().setLinvel(...s.velocityMps!):R.RigidBodyDesc.dynamic().setCcdEnabled(true)
    desc.setTranslation(...s.body.center)
    const friction=s.push?.friction??s.surface?.friction??.45,restitution=s.surface?.restitution??.05
    if(s.push)desc.lockRotations().enabledTranslations(s.push.axis==='x',true,s.push.axis==='z')
    const dynamic=world.createRigidBody(desc)
    const shape=([x,y,z]:Vec)=>R.ColliderDesc.cuboid(x/2,y/2,z/2).setFriction(s.surface?.friction??.45).setRestitution(restitution)
    const oriented=(box:Study['body'])=>{
      const half=-(box.yaw??0)/2
      return shape(box.size).setRotation({x:0,y:Math.sin(half),z:0,w:Math.cos(half)})
    }
    const collider=world.createCollider(oriented(s.body).setFriction(friction).setMass(s.massKg),dynamic)
    const obstacles=new Map<number,number>()
    s.obstacles.forEach((b,index)=>{
      const fixed=world.createCollider(oriented(b).setTranslation(...b.center),base)
      obstacles.set(fixed.handle,index)
    })
    // Resting on the floor is support, not an obstruction to travel.
    if(s.push)world.createCollider(oriented(s.push.floor).setFriction(friction).setTranslation(...s.push.floor.center),base)
    if(s.force)dynamic.addForce(vector(s.force),true)
    if(s.torque)dynamic.addTorque(vector(s.torque),true)
    const j=s.joint
    if(j){
      const a=vector(j.anchor),b=vector(j.anchor.map((n,i)=>n-s.body.center[i]) as Vec)
      const desc=j.kind==='hinge'?R.JointData.revolute(a,b,{x:0,y:j.reverse?1:-1,z:0}):R.JointData.prismatic(a,b,{x:0,y:0,z:1})
      const joint=world.createImpulseJoint(desc,base,dynamic,true) as R.RevoluteImpulseJoint|R.PrismaticImpulseJoint
      joint.setLimits(0,j.travel)
      joint.configureMotorPosition(j.travel,68,17)
    }
    const frames:Frame[]=[]
    for(let step=0;step<=Math.round(s.seconds*s.hz);step++){
      if(s.push&&step===Math.round(s.push.duration*s.hz)+1)dynamic.resetForces(true)
      if(step)world.step()
      const p=dynamic.translation(),q=dynamic.rotation()
      let hit:number|undefined
      world.contactPairsWith(collider,other=>{
        const index=obstacles.get(other.handle)
        if(index===undefined)return
        world.contactPair(collider,other,m=>{
          for(let i=0;i<m.numContacts();i++)if(m.contactDist(i)<=.0001)hit=index
        })
      })
      const angle=(j?.reverse?2:-2)*Math.atan2(q.y,q.w)
      if(![p.x,p.y,p.z,q.x,q.y,q.z,q.w,angle].every(Number.isFinite))throw Error('Solver produced an invalid frame')
      frames.push({rotation:[q.x,q.y,q.z,q.w],time:step/s.hz,center:[p.x,p.y,p.z],angle,contact:hit!==undefined,hit})
    }
    return lockResult({revision:s.revision,engine:'Rapier '+R.version(),hz:s.hz,frames,
      diagnostics:{mode,inertiaKgM2:localInertia(s.body,s.massKg),dt:1/s.hz,steps:frames.length-1,
        contacts:frames.filter(f=>f.contact).length,friction,restitution,
        source:s.surface?(s.surface.source+(s.push?.friction!==undefined?' with component friction':'')):(s.push?.friction!==undefined?'Component friction, illustrative restitution':'Illustrative defaults')}})
  }finally{world.free()}
}
