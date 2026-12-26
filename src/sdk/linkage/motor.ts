import {advance,reading,response,reactionsAt,type Load,type MotionState} from './drive'
import type {Sweep} from './sweep'
import type {Vector3SI} from '../physics'

export const previewDensity=2700
export type RotaryDrive=ReturnType<typeof createDrive>

/** Illustrative motor, sized for an initial unloaded acceleration of 1.5 rad/s².
 * Integrate a single generalized coordinate, irrespective of rendering cadence.
 * Geometry and inertia are sampled by the worker only when the study changes. */
export function createDrive(s:Sweep,gravity:Vector3SI,sign:number,angle:number){
  if(s.slide||Math.abs(sign)!==1)throw Error('A rotary drive requires an aligned shaft.')
  const inertia=reading(s,0,0)*previewDensity
  const rated=1.5*inertia*sign
  const load:Load={torque:rated,force:[0,0,0],thrust:0,density:previewDensity,gravity:[...gravity],damping:inertia}
  let state:MotionState={q:sign*angle,speed:0}
  let debt=0
  const dt=1/240
  function tick(seconds:number){
    if(!(seconds>=0&&Number.isFinite(seconds)))throw Error('Invalid animation time.')
    // Allow expensive CPU frames to advance in real time, but cap work after
    // a suspended tab to 60 substeps instead of replaying the entire absence.
    debt+=Math.min(.25,seconds)
    let stopped=false
    while(debt+1e-12>=dt){
      const next=advance(s,state,load,dt)
      state=next
      debt-=dt
      if(next.stopped){debt=0;stopped=true;break}
    }
    return {degrees:state.q*sign*180/Math.PI,stopped}
  }
  function report(held=false){
    const {q,speed}=state
    const at=s.cycle?((q%s.high)+s.high)%s.high:q
    return {reactions:reactionsAt(s,{q:at,speed},load,held),rpm:speed*sign*30/Math.PI,torque:load.torque*sign,gravity:response(s,{q:at,speed},load).gravity*sign,
      angles:s.followers.map((_,i)=>reading(s,at,8+i)*180/Math.PI)}
  }
  if(s.cycle)state.q=((state.q%s.high)+s.high)%s.high
  return {tick,report,context:(held:boolean)=>({state,load,held}),retune(next:Sweep){s=next},notes:s.notes,drive:(direction:1|-1|0)=>{load.torque=rated*direction}}
}
