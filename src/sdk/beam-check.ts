import {beamCase} from './loads'
import type {MemberReport} from './member'

/** Pinned uniform Euler–Bernoulli span. Mode scale is arbitrary, not motion under load. */
export function bendingModes(r:MemberReport){
 const L=r.study.spanM,{modulusPa:E,inertiaM4:I}=r.study.section
 const massPerM=r.material.densityKgM3*r.areaM2
 if(![L,E,I,massPerM].every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid vibration inputs.')
 const factor=Math.sqrt(E*I/massPerM)/(2*Math.PI)
 const modes=[1,2,3].map(order=>{
  const k=order*Math.PI/L,hz=k*k*factor
  if(!Number.isFinite(hz)||hz<=0)throw Error('Vibration range exceeded.')
  const nodesM=Array.from({length:order-1},(_,i)=>L*((i+1)/order))
  const samples=Array.from({length:97},(_,i)=>({xM:L*(i/96),relative:i*order%96===0?0:Math.sin(order*i*Math.PI/96)}))
  // Central-difference eigenvalue of the simply supported discrete operator.
  const grids=[24,48,96].map(intervals=>{
   const angle=order*Math.PI/(2*intervals)
   const discreteHz=hz*(Math.sin(angle)/angle)**2
   return {intervals,discreteHz,errorHz:hz-discreteHz}
  })
  return {order,hz,nodesM,samples,grids}
 })
 return {solver:'Uniform pinned bending modes 1',massPerM,modes,
  limitations:'Bare uniform beam only. Static loads do not add mass. No damping, forcing, connection flexibility or resonance assessment.'}
}

/** Compare successive midpoint solutions at coincident stations. The exact
 * maximum may lie between samples. Keep sampling and integration error separate. */
export function convergence(r:MemberReport){
 let previous:ReturnType<typeof beamCase>['rows']|undefined
 const levels=[64,128,256,512,1024,2048].map(intervals=>{
  const result=beamCase(r.study,intervals/2)
  const rows=result.rows
  const gridPeakM=Math.max(...rows.map(p=>p.downM))
  const changeM=previous?Math.max(...previous.map((p,i)=>Math.abs(p.downM-rows[i*2].downM))):null
  const peakDifferenceM=Math.abs(gridPeakM-r.sag.downM)
  if(![gridPeakM,peakDifferenceM,changeM??0].every(Number.isFinite))throw Error('Refinement out of range.')
  previous=rows
  return {intervals,gridPeakM,changeM,peakDifferenceM}
 })
 return {solver:'Midpoint curvature integration 1',levels,referencePeakM:r.sag.downM,
  referenceAtM:r.sag.xM,referenceSolver:r.solver,source:r.material.card.source,issue:r.material.card.revision,
  limitations:'Change compares matching stations. Peak difference includes sampling error. Agreement cannot establish physical validity.'}
}
