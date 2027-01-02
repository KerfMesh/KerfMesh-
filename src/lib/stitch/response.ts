import { loopSlide, translator } from '../physics/response'
import { fabricProbe } from '../physics/puncture'
import { solveFold } from '../physics/strand'
import { fork, forkTravel, noseMM, penPose, ramp, sourcePen, xA, xB, type Pose } from './path'
import type { PressFrame, StitchSettings } from './press'

/** Local vertical mode of a supported patch. Moving shafts drag the cloth.
 * At rest, dry friction can hold a patch but cannot drive it further. */
function swatch(settings:StitchSettings,initialMM:number) {
  const k=settings.supportNm,probe=fabricProbe(settings)
  const patch=translator(.00012,k,settings.supportDamping,-.0008,.0008)
  let depth=-initialMM/1000
  let reading=probe.step(depth,.001)
  function substep(end:number,dt:number) {
    const travel=end-depth
    depth=end
    reading=probe.step(depth,dt)
    const {forceN}=reading
    const held=Math.min(forceN,Math.max(-forceN,k*patch.displacementM))
    const load=Math.abs(travel)>1e-10 ? forceN*Math.sign(travel) : held
    patch.step(load,dt)
  }
  function step(tipMM:number,dt:number) {
    // A rupture can take less than one press step. Resolve contact along
    // the tip segment before returning to the regular thread time step.
    const start=depth,end=-tipMM/1000
    const nearSurface=Math.min(start,end)<.001 && Math.max(start,end)>0
    const count=nearSurface?Math.min(128,Math.ceil(dt*4800)):1
    for(let i=1;i<=count;i++) substep(start+(end-start)*i/count,dt/count)
    const flex=patch.displacementM
    return 1000*(reading.pierced?flex:Math.min(flex,reading.indentation))
  }
  return {step,get reading(){return reading}}
}

export function contacts(p:StitchSettings,initial:Pose) {
  const a=swatch(p,initial.tip[0]), b=swatch(p,initial.tip[1])
  return (pose:Pose,dt:number):PressFrame['contact']=>{
    pose.flex=[a.step(pose.tip[0],dt),b.step(pose.tip[1],dt)]
    return [a.reading,b.reading]
  }
}

/** Intersect the actual finite under-cloth segment with the pickup plane.
 * A crossing of an extension beyond either endpoint cannot be captured. */
export function captureMargin(p:StitchSettings,deflectionMM=0,{eye,jaw}=penPose(.29)) {
  const y=-p.thicknessMM-.14-deflectionMM
  const u=(jaw[1]-y)/(eye[1]-y)
  if(!(u>=0 && u<=1)) return -sourcePen.strandMM/2
  const x=xA+.15+(eye[0]-xA-.15)*u
  const z=.11*(1-u)+eye[2]*u
  const lateral=p.catcherMM-Math.abs(x-jaw[0]-p.offsetMM)
  const transverse=sourcePen.openMM/2-p.padMM-Math.abs(z-jaw[2])
  return Math.min(lateral,transverse)-sourcePen.strandMM/2
}

function latch(p:StitchSettings) {
  let margin:number|null=null, held=false
  return (pose:Pose,previous:PressFrame)=>{
    if(pose.grip && margin===null) {
      margin=captureMargin(p,pose.flex[0],pose)
      held=margin>0 && previous.thread.gripN>0 && previous.contact.every(c=>c.pierced)
    }
    pose.pickupMarginMM=margin
    pose.grip=pose.grip && held
    pose.captured=held
  }
}

// A pair of tapered noses first enters at the center of the bight. Once
// inside, the fork prescribes a minimum separation until the jaw lets go.
// The 0.30 mm offset allows for the tine, strand radius and running clearance.
const radius=sourcePen.strandMM/2
function insideLimit(inside:boolean,half:number,center:number) {
  return inside || half>radius+Math.abs(center-fork)
}

function engagement(pose:Pose,phase:number,inside:boolean) {
  if(inside) return 1
  if(!pose.insert) return 0
  const tip=.69+forkTravel(phase,pose.insert)-noseMM
  return Math.max(0,Math.min(1,(radius-tip)/(noseMM+radius)))
}

function supportBight(p:StitchSettings) {
  let inside=false
  return (pose:Pose,phase:number,tensionN:number)=>{
    pose.spread=0
    if(!pose.captured) return
    const bottom=.14-pose.flex[1], length=pose.jaw[1]-bottom
    if(length<=radius) return
    const args={spanM:length/1000,radiusM:radius/1000,tensionN,rigidityNm2:p.bendNm2}
    const free=solveFold({...args,guideM:0})
    // Only the portion emerging above the exit can bend freely. Resolve
    // onset over one strand diameter to avoid an instantaneous work jump.
    const emerged=ramp(length,radius,3*radius)
    pose.legBendMM=1000*free.freeM*emerged
    pose.bendJ=free.bendJ*emerged
    const u=(1.8-bottom)/length
    if(!(u>0 && u<1)) return
    const shape=Math.sin(Math.PI*u)
    const half=.15*(1-u)+pose.legBendMM*shape
    pose.apertureMM=2*(half-radius)
    const depth=engagement(pose,phase,inside)
    if(!depth) return
    const center=xB+u*(pose.jaw[0]-xB)
    const width=pose.span+.30
    pose.spreaderMM=Math.max(0,width-half)*depth
    const guideM=(pose.legBendMM+pose.spreaderMM/shape)/1000
    const bent=solveFold({...args,guideM})
    pose.spreaderN=bent.loadN*(1-pose.release)
    if(!insideLimit(inside,half,center) || pose.spreaderN>p.spreaderN) {
      pose.loopFailure='Keeper could not enter loop'
      return
    }
    pose.bendJ=bent.bendJ*(1-pose.release)
    pose.spread=depth
    pose.apertureMM+=2*pose.spreaderMM
    inside=depth===1
  }
}

/** The cams determine when each loop can clear the fork or jaws. Friction
 * and tension determine how far it gets before the next operation. */
export function loopResponse(p:StitchSettings) {
  const settle=loopSlide(.0024,p.slideResistanceN,p.slideDamping)
  const transfer=loopSlide(.00196,p.slideResistanceN,p.slideDamping)
  const catchStrand=latch(p), support=supportBight(p)
  return (pose:Pose,phase:number,previous:PressFrame,dt:number)=>{
    const t=previous.thread.tensionN
    const delta=phase-(phase<previous.phase?0:previous.phase)
    const elapsed=(start:number)=>delta>0?dt*Math.min(1,Math.max(0,(phase-start)/delta)):dt
    catchStrand(pose,previous)
    pose.seat=phase>.601?settle(t,elapsed(.601)):0
    pose.release=phase>.79 && pose.captured?transfer(t,elapsed(.79)):0
    support(pose,phase,t)
    if(phase>=.79 && pose.spread<1) pose.loopFailure='Keeper could not enter loop'
  }
}
