/** Lumped spring/damper model under a prescribed penetrating tip.
 * Down is positive displacement. Units N, m, s. Force drops to shaft drag
 * after rupture. The split fabric relaxes towards the unloaded plane. */
export interface FabricContact {
  stiffness:number
  damping:number
  ruptureN:number
  dragN:number
}
function validStep(depthM:number,dt:number) {
  if (!Number.isFinite(depthM)||!Number.isFinite(dt)||dt<=0) throw Error('Invalid tip step')
}
export function fabricProbe(p:FabricContact) {
  if (!Object.values(p).every(v=>Number.isFinite(v)&&v>=0) || p.stiffness<=0 || p.ruptureN<=0)
    throw Error('Invalid fabric response')
  let indentation=0, pierced=false, depth=0, work=0, peak=0
  function step(depthM:number,dt:number) {
    validStep(depthM,dt)
    const travel=depthM-depth
    const contact=Math.max(0,depthM)
    const compression=p.stiffness*contact+p.damping*Math.max(0,travel/dt)
    const reaction=pierced ? p.dragN : Math.min(compression,p.ruptureN)
    const forceN=contact>0?reaction:0
    const distance=Math.abs(contact-Math.max(0,depth))
    if (pierced || travel>0) work+=reaction*distance
    peak=Math.max(peak,forceN)
    if (contact>0 && compression>=p.ruptureN) pierced=true
    const relax=p.damping>0?Math.exp(-dt*p.stiffness/p.damping):0
    indentation=pierced ? indentation*relax : contact
    depth=depthM
    return {indentation,forceN,pierced,workJ:work,peakN:peak}
  }
  return {step}
}
