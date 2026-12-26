import {reactionsAt,type MotionState,type Load} from './drive'
import {actuate} from './actuators'
import {pose,restoreGeometry,type Geometry} from './spatial'
import {intermediate,type Progress} from './travel-data'
import type {Sweep} from './sweep'
import type {Frame} from './constraints'

export type Circuit={areaMm2:number;flowMlS:number;pressureBar?:number}
export const exampleCircuit:Circuit={areaMm2:200,flowMlS:1,pressureBar:0}

// A rest-to-rest quintic reaches a peak slope of 15/8 at half travel.
// Each independently supplied cylinder must respect the per-leg flow cap.
export function duration(distanceM:number,{areaMm2,flowMlS}:Circuit){
 const seconds=1.875*distanceM*areaMm2/flowMlS
 if(!(Number.isFinite(seconds)&&areaMm2>0&&flowMlS>0&&distanceM>=0))throw Error('Invalid hydraulic settings.')
 if(seconds>30)throw Error('Travel exceeds 30 s. Increase flow or reduce the stroke.')
 return Math.max(.75,seconds)
}
export function profile(t:number):Progress{
 const x=Math.max(0,Math.min(t,1)),y=1-x
 return {u:Math.min(1,x*x*x*(10+x*(-15+6*x))),velocity:30*x*x*y*y,acceleration:60*x*y*(1-2*x)}
}
function evaluate({rotor}:Geometry,lower:ReturnType<typeof actuate>){
 let saved:Frame|undefined,last=NaN
 return (angle:number)=>{
  if(saved&&last===angle)return saved
  const f=pose(rotor,angle,lower.move)
  if(!(f.error<1e-6))throw Error('Actuator travel exceeds joint tolerance.')
  for(const {id,move} of lower.placements)f.moves[id]=move
  saved=f;last=angle
  return f
 }
}
export function strokePath(start:Sweep,end:Sweep,circuit:Circuit){
 const {grid,geometry,controls}=end
 if(!grid||!geometry||!controls||!start.controls||start.driver!==end.driver)throw Error('No matched actuator path.')
 const initial=start.controls.strokes
 if(grid.from.some((v,i)=>v!==initial[i]))throw Error('Actuator start changed.')
 const travel=Math.max(...grid.to.map((v,i)=>Math.abs(v-grid.from[i])))
 const seconds=duration(travel,circuit)
 const rig=restoreGeometry(geometry)
 function sample(elapsed:number):Sweep{
  if(elapsed>=seconds)return end
  const {u,velocity,acceleration}=profile(elapsed/seconds)
  const progress={u,velocity:velocity/seconds,acceleration:acceleration/seconds**2}
  const strokes=intermediate(grid!.from,grid!.to,u)
  const lower=actuate(rig.rig,strokes)
  const {axis,plate}=rig.rotor
  const tilt=axis.d.angleTo(plate.d.clone().transformDirection(lower.move))*180/Math.PI
  const exact=evaluate(rig,lower)
  return {...end,progress,exact,previous:start,controls:{...controls!,strokes,tilt,residual:lower.residual},
   label:'Swashplate · '+tilt.toFixed(2)+'° · '+Math.round(u*100)+'% travel'}
 }
 return {seconds,sample}
}

export type DriveContext={load:Load;state:MotionState;held:boolean}
export function pressureLimit(s:Sweep,c:Circuit,context:DriveContext){
 const {state,load,held}=context
 const limit=c.pressureBar??0
 if(limit===0)return
 if(!(limit>0&&limit<=1000&&c.areaMm2>0))throw Error('Invalid pressure settings.')
 const force=reactionsAt(s,state,load,held)
 if(!force||!force.every(Number.isFinite))throw Error('Pressure check unavailable. Remove the point force or disable the limit.')
 const demand=force.map(f=>Math.abs(f)*10/c.areaMm2)
 const peak=Math.max(...demand)
 if(peak>limit)return 'Pressure cutoff on '+ 'ABC'[demand.indexOf(peak)]+' · '+Number(peak.toPrecision(4))+' bar required, '+limit+' bar available.'
}

type Guard={context:()=>DriveContext;lock:(s:Sweep)=>Promise<Sweep>}
/** Check every 1/240 second of the imposed profile, even across a slow frame.
 * The latest measured shaft state is held over that short interval. On trip
 * hydraulically lock all legs at the last accepted pose and rebuild its sweep. */
export async function moveStrokes(start:Sweep,end:Sweep,signal:AbortSignal,circuit:Circuit,show:(s:Sweep)=>void,guard?:Guard){
 signal.throwIfAborted()
 if(!end.grid?.steps){show(end);return {study:end,problem:''}}
 if(circuit.pressureBar&&!guard)throw Error('Pressure limit requires the drive state.')
 const path=strokePath(start,end,circuit)
 let accepted=start
 const problem=await new Promise<string|undefined>((resolve,reject)=>{
  let handle=0,elapsed=0,last=performance.now()
  const cancel=()=>{cancelAnimationFrame(handle);reject(signal.reason)}
  const close=()=>signal.removeEventListener('abort',cancel)
  const probe={...end}
  function step(now:number){
   if(now-last<32){handle=requestAnimationFrame(step);return}
   const target=Math.min(path.seconds,elapsed+Math.min(.1,(now-last)/1000));last=now
   try{
    if(circuit.pressureBar){
     const context=guard!.context()
     for(let t=elapsed;;t=Math.min(target,t+1/240)){
      const {u,velocity,acceleration}=profile(t/path.seconds)
      probe.progress={u,velocity:velocity/path.seconds,acceleration:acceleration/path.seconds**2}
      const trip=pressureLimit(probe,circuit,context)
      if(trip){close();resolve(trip);return}
      if(t===target)break
     }
    }
    elapsed=target
    accepted=path.sample(elapsed)
    show(accepted)
    if(accepted===end){close();resolve(undefined)}
    else handle=requestAnimationFrame(step)
   }catch(e){close();show(start);reject(e)}
  }
  signal.addEventListener('abort',cancel,{once:true})
  handle=requestAnimationFrame(step)
 })
 if(problem&&accepted!==start){
  const held={...accepted,progress:{u:accepted.progress!.u,velocity:0,acceleration:0}}
  show(held)
  try{
   accepted=await guard!.lock(held)
   signal.throwIfAborted()
   show(accepted)
  }catch(e){if(!signal.aborted)show(start);throw e}
 }
 return {study:accepted,problem:problem??''}
}
