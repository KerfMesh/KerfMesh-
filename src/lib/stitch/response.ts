import { loopSlide, translator } from '../physics/response'
import { fabricProbe } from '../physics/puncture'
import type { Pose } from './path'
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

/** The cams determine when each loop can clear the fork or jaws. Friction
 * and tension determine how far it gets before the next operation. */
export function loopResponse(p:StitchSettings) {
  const settle=loopSlide(.0024,p.slideResistanceN,p.slideDamping)
  const transfer=loopSlide(.00196,p.slideResistanceN,p.slideDamping)
  return (pose:Pose,phase:number,previous:PressFrame,dt:number)=>{
    const t=previous.thread.tensionN
    const elapsed=(start:number)=>Math.min(dt,Math.max(0,(phase-start)*p.periodS))
    pose.seat=phase>.601?settle(t,elapsed(.601)):0
    pose.release=phase>.79?transfer(t,elapsed(.79)):0
  }
}
