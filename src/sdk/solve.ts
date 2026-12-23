import R from '@dimforge/rapier3d-compat'
import { validate,type Study,type Vec,type Result,type Frame } from './dynamics'
const vector=([x,y,z]:Vec)=>({x,y,z})
let ready:Promise<void>|undefined
export async function solve(s:Study):Promise<Result>{
  validate(s)
  await (ready??=R.init())
  const world=new R.World(vector(s.gravity))
  try {
    world.timestep=1/s.hz
    world.numSolverIterations=10
    const base=world.createRigidBody(R.RigidBodyDesc.fixed())
    const dynamic=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...s.body.center).setCcdEnabled(true))
    const shape=([x,y,z]:Vec)=>R.ColliderDesc.cuboid(x/2,y/2,z/2).setFriction(.45).setRestitution(.05)
    const collider=world.createCollider(shape(s.body.size).setMass(s.massKg),dynamic)
    for(const b of s.obstacles){
      const half=-(b.yaw??0)/2
      world.createCollider(shape(b.size).setTranslation(...b.center)
        .setRotation({x:0,y:Math.sin(half),z:0,w:Math.cos(half)}),base)
    }
    if(s.force)dynamic.addForce(vector(s.force),true)
    if(s.torque)dynamic.addTorque(vector(s.torque),true)
    const j=s.joint
    if(j){
      const a=vector(j.anchor),b=vector(j.anchor.map((n,i)=>n-s.body.center[i]) as Vec)
      const desc=j.kind==='hinge'?R.JointData.revolute(a,b,{x:0,y:-1,z:0}):R.JointData.prismatic(a,b,{x:0,y:0,z:1})
      const joint=world.createImpulseJoint(desc,base,dynamic,true) as R.RevoluteImpulseJoint|R.PrismaticImpulseJoint
      joint.setLimits(0,j.travel)
      joint.configureMotorPosition(j.travel,68,17)
    }
    const frames:Frame[]=[]
    for(let step=0;step<=Math.round(s.seconds*s.hz);step++){
      if(step)world.step()
      const p=dynamic.translation(),q=dynamic.rotation()
      let contact=false
      world.contactPairsWith(collider,other=>world.contactPair(collider,other,m=>{
        for(let i=0;i<m.numContacts();i++) if(m.contactDist(i)<=.0001)contact=true
      }))
      const angle=-2*Math.atan2(q.y,q.w)
      if(![p.x,p.y,p.z,angle].every(Number.isFinite))throw Error('Solver produced an invalid frame')
      frames.push({time:step/s.hz,center:[p.x,p.y,p.z],angle,contact})
    }
    return {revision:s.revision,engine:'Rapier '+R.version(),hz:s.hz,frames}
  }finally{world.free()}
}
