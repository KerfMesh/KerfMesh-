import {compileDrive, motorArc, type Transmission, type DriveBody} from '../physics/mechanism'
import {camLift, forkTravel, penPose, pitch, ramp} from './path'
import type {Experiment, PressFrame, StitchSettings} from './press'

const turn=2*Math.PI, c=Math.cos(Math.PI/12)
const crank:Transmission={kind:'pin',from:'wheel',to:'slide',rodM:.0134,radiusM:.0044,offsetM:.048}
const rest=.0105
// Lower rail face on A and the matching upper face of the removable stop.
// X and Z are constrained by the guide, so the signed gap is vertical.
const faceOffsetMM=23.597-.5865
export const stopTopMM=faceOffsetMM-(10.5-6)*c
const stop={id:'A crosshead / stop',gapM:(r:Record<string,number>)=>
  r.headA-rest*c+(faceOffsetMM-stopTopMM)/1000}

function auxiliary(mode:Experiment,bodies:DriveBody[],joints:Transmission[]) {
  function track(id:string,mass:number,mm:(t:number)=>number,connected=true) {
    bodies.push({id,inertia:mass,rest:mm(0)/1000})
    if(connected)joints.push({kind:'cam',from:'shaft',to:id,liftM:q=>mm(q/turn)/1000})
  }
  track('keeper',.0004,t=>penPose(t).span)
  track('carriage',.0006,t=>forkTravel(t,penPose(t).insert))
  track('sleeve',.0004,t=>1.48*(ramp(t,.207,.228)-ramp(t,.274,.309)
    +ramp(t,.788,.822)-ramp(t,.874,.908)),mode!=='cutB')
  track('left',.0004,t=>-.1+.6*(ramp(t,.851,.87)-ramp(t,.985,1)))
  track('right',.0004,t=>.5-.6*(ramp(t,.825,.85)-ramp(t,.985,1)))
  track('return',.0002,t=>pitch*(1-ramp(t,.02,.135)))
}

/** A pin engages each inclined slider in a horizontal slot. The vertical
 * crosshead displacement is the projected stroke, not a varying rod length. */
function buildPen(mode:Experiment,p:StitchSettings) {
  const bodies:DriveBody[]=[
    {id:'wheel',inertia:p.inertiaKgM2},{id:'slide',inertia:.0025},
    {id:'shaft',inertia:2e-7},{id:'foot',inertia:p.movingKg},
  ]
  const joints:Transmission[]=[
    crank,{kind:'fixed',from:'wheel',to:'shaft'},
    {kind:'cam',from:'shaft',to:'foot',liftM:q=>.001*pitch*ramp(q/turn,.87,.985)},
  ]
  auxiliary(mode,bodies,joints)
  for(const id of ['a','b'] as const) {
    const side=id.toUpperCase(),cam='cam'+side,head='head'+side,link='link'+side
    bodies.push({id:cam,inertia:1.7e-7},{id:head,inertia:.0015},
      {id:link,inertia:.0008,rest:rest*c},{id,inertia:.002,rest,limits:[-1e-8,rest+1e-8]})
    joints.push({kind:'revolute',from:'shaft',to:cam,ratio:1},
      {kind:'cam',from:cam,to:head,liftM:q=>.001*c*camLift(q/turn)[id]},
      {kind:'slide',from:link,to:id,ratio:1/c})
    if(mode!=='cut'+side) joints.push({kind:'fixed',from:head,to:link})
  }
  return compileDrive(bodies,'wheel',joints,mode==='jam'?[stop]:[])
}

function placed(r:Record<string,number>) {
  return {angleRad:r.wheel,crankY:r.slide*1000,
    footA:r.left*1000,footB:r.right*1000,walkMM:-1000*(r.return+r.foot),
    open:r.sleeve/.00148,forkMM:1000*r.carriage,followerA:r.headA*1000/c,followerB:r.headB*1000/c}
}
function placedPose(r:Record<string,number>) {
  const pose=penPose(r.wheel/turn,{a:r.a*1000,b:r.b*1000})
  pose.feed=r.foot*1000/pitch
  pose.grip=pose.grip && r.sleeve<1e-9
  pose.span=r.keeper*1000
  return pose
}
export function wheelDrive(mode:Experiment,p:StitchSettings) {
  const mechanism=buildPen(mode,p)
  const disconnected=mechanism.audit.disconnected
  const initial={...placed(mechanism.sample(0)),disconnected,torqueNm:0,loadNm:0,speedRadS:0,
    elapsedS:0,dt:0,workJ:0,peakNm:0}
  const stepRad=turn/p.steps
  const torqueLimitNm=mode==='locked'?0:p.torqueNm
  function reason(stalled:boolean,hit:string) {
    if(mode==='locked')return 'Wheel locked'
    if(stalled)return 'Wheel stalled'
    return hit?'Guide stop contacted':''
  }
  function advance(state:PressFrame) {
    const start=state.phase===1,prior=state.drive
    const from=start?0:prior.angleRad
    const index=Math.round(from/stepRad)+1
    const target=turn*(index/p.steps)
    const {q,hit}=mechanism.sweep(from,target)
    const resistance=mechanism.reflect((from+q)/2,{
      a:state.contact[0].forceN*c,b:state.contact[1].forceN*c,foot:p.feedResistanceN,
    })
    // Explicit staggered coupling. Strand work from the last completed
    // angular cell contributes the reaction at the next drive solve.
    const loadNm=resistance.resistance+p.frictionNm+(start?0:state.yarnNm)
    const motor=motorArc({deltaRad:q-from,inertiaBefore:mechanism.reflect(from).inertia,
      inertiaAfter:mechanism.reflect(q).inertia,speedRadS:prior.speedRadS,
      speedLimitRadS:turn/p.periodS,torqueLimitNm,resistanceNm:loadNm})
    const r=mechanism.sample(motor.stalled?from:q)
    const drive={...placed(r),disconnected,torqueNm:motor.torqueNm,loadNm,
      speedRadS:hit?0:motor.speedRadS,elapsedS:prior.elapsedS+motor.dt,dt:motor.dt,
      peakNm:Math.max(prior.peakNm,motor.torqueNm),workJ:(start?0:prior.workJ)+motor.workJ}
    const failure=reason(motor.stalled,hit)
    return {drive,pose:placedPose(r),phase:hit?r.wheel/turn:index/p.steps,failure}
  }
  return {initial,advance}
}
export type WheelState=ReturnType<typeof wheelDrive>['initial']
