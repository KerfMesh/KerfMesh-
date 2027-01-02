import { contacts, loopResponse } from './response'
import { createFilament, type FilamentState } from '../physics/filament'
import type { fabricProbe } from '../physics/puncture'
import { penPose, pitch, yarnRoute, sourcePen, type Pose } from './path'

import { wheelDrive, type WheelState } from './drive'
export { sourcePen } from './path'
export { captureMargin } from './response'

export const experiments = {
  revised:'Revised', locked:'Lock wheel', cutA:'Remove link A', cutB:'Remove link B',
  stall:'Low torque', jam:'Block slide', noGuide:'No spreader', original:'As drawn', weak:'Weak jaw', loose:'No take-up',
  skid:'Foot slip', misaligned:'Offset jaw', thick:'Thick cloth', short:'Short reel', low:'Light press',
  snag:'Sticky thread',
} as const
export type Experiment=keyof typeof experiments
export const maxPresses=12
export const nominal={
  torqueNm:.045, inertiaKgM2:1.25e-6, frictionNm:.00018, bendNm2:2e-9, spreaderN:.9,
  thicknessMM:.585, padMM:.035, padNPerMM:52, jawMu:.35, offsetMM:0, catcherMM:.17,
  takeUpMM:28, reelMM:1000, brakeNm:.0014, breakN:3, threadNPerM:500, keeperN:.85,
  clampN:3, footMu:.4, feedResistanceN:.3, movingKg:.012,
  inputN:18, travelMM:4, efficiency:.64, periodS:1.2, steps:360,
  supportNm:850, supportDamping:8, slideResistanceN:.045, slideDamping:3.3,
  stiffness:3700, damping:3, ruptureN:1.25, dragN:.19,
}
export type StitchSettings=typeof nominal
const variations:Record<Experiment,Partial<StitchSettings>>={
  revised:{}, locked:{}, cutA:{}, cutB:{}, jam:{}, stall:{torqueNm:.005}, noGuide:{spreaderN:0},
  original:{padMM:0,takeUpMM:0,clampN:0}, weak:{padNPerMM:16},
  loose:{takeUpMM:0},skid:{footMu:.07},misaligned:{offsetMM:.03},thick:{thicknessMM:1.2},short:{reelMM:45},low:{inputN:1},snag:{slideDamping:9},
}
function checked(mode:Experiment,custom:Partial<StitchSettings>) {
  const p={...nominal,...variations[mode],...custom}
  if (!Object.hasOwn(experiments,mode) || Object.values(p).some(n=>!Number.isFinite(n)||n<0))
    throw Error('Invalid stitch study')
  return validateTiming(p)
}
function validateTiming(p:StitchSettings) {
  if (p.periodS<.1 || p.periodS>60 || p.efficiency>1 || p.thicknessMM<.1 || p.thicknessMM>3)
    throw Error('Check press duration, efficiency and swatch thickness')
  if (!Number.isSafeInteger(p.steps) || p.steps<120 || p.steps>6000)
    throw Error('Invalid steps per cycle')
  return p
}
function threadSystem(p:StitchSettings) {
  const penetration=Math.max(0,p.padMM-(sourcePen.seatMM-sourcePen.strandMM)/2)
  const initial=yarnRoute(0,0,p.thicknessMM).freeMM
  // Thread the machine with a preloaded dancer, allowing initial recovery.
  const reserve=Math.min(2,p.takeUpMM)
  const reel=createFilament((initial-reserve)/1000,{
    jawNormalN:penetration*p.padNPerMM, jawMu:p.jawMu,breakN:p.breakN,
    takeUpCapacityM:p.takeUpMM/1000,takeUpRateNm:8,brakeNm:p.brakeNm,
    supplyM:p.reelMM/1000,stiffnessNm:p.threadNPerM,
  })
  if(reserve) reel.step(initial/1000,0,1/1000)
  return reel
}
type Probe=ReturnType<ReturnType<typeof fabricProbe>['step']>
export function pressPhase(t:number) {
  if (t<.19) return 'Pierce cloth'
  if (t<.31) return 'Capture thread'
  if (t<.55) return 'Pull through'
  if (t<.655) return 'Seat last loop'
  if (t<.79) return 'Catch new loop'
  if (t<.87) return 'Release jaw'
  return 'Advance cloth'
}
export interface PressFrame {
  mode:Experiment
  drive:WheelState
  yarnNm:number
  cycle:number
  completed:number
  phase:number
  feedMM:number
  reloads:number
  pose:Pose
  contact:[Probe,Probe]
  thread:FilamentState
  pickupMarginMM:number|null
  feedLoadN:number
  workMJ:number
  maxGripLoadN:number
  maxSlackMM:number
  failure:string
}
function pickupCheck(s:PressFrame) {
  if (s.drive.disconnected.length) return 'Needle '+s.drive.disconnected.at(-1)!.toUpperCase()+' disconnected'
  if (!s.contact.every(c=>c.pierced)) return 'Fabric did not puncture'
  if ((s.pickupMarginMM??0)<=0) return 'Jaw missed the strand'
  if (!s.thread.gripN) return 'No pinch at the jaw seat'
  return ''
}
function transferCheck(s:PressFrame,p:StitchSettings) {
  if (s.thread.tensionN<=.025 || s.thread.slackM>.00025) return 'Slack loop lost at transfer'
  if (s.thread.tensionN*2>p.keeperN) return 'Keeper overloaded'
  if (s.pose.tip.some(v=>v<0)) return 'Needle still in cloth'
  if (s.pose.span<1.1) return 'Keeper did not spread'
  return ''
}
function checkDrive(s:PressFrame,p:StitchSettings) {
  if (s.workMJ>p.inputN*p.travelMM*p.efficiency) return 'Press ran out of energy'
  if (s.feedLoadN>p.footMu*p.clampN) return 'Feed foot slipped'
  return ''
}
function failed(s:PressFrame,p:StitchSettings) {
  const f=s.thread
  if (f.broken) return 'Thread broke'
  if (f.empty) return 'Reel exhausted'
  if (s.phase>=.865 && s.pose.release<1) return 'Loop did not reach the keeper'
  if (s.phase>=.31 && s.phase<.32) return pickupCheck(s) || checkDraw(s,p)
  return checkDraw(s,p)
}
function unseated(s:PressFrame) {
  return s.cycle && s.phase>=.658 && s.pose.seat<1
}
function checkDraw(s:PressFrame,p:StitchSettings) {
  const f=s.thread
  if (s.pose.loopFailure) return s.pose.loopFailure
  if (unseated(s)) return 'Previous loop still open'
  if (f.slip) return 'Thread slipped in jaws'
  if (s.phase>.31 && f.slackM>.0006) return 'Too much slack on return'
  if (s.phase>=.79 && s.phase<.87) return transferCheck(s,p) || checkDrive(s,p)
  return checkDrive(s,p)
}
function feedLoad(p:StitchSettings,t:number,thread:FilamentState,drive:WheelState,prior:WheelState) {
  if (t<.87 || t>=.985) return 0
  // Upper bound on pull of the connector and both legs of the held loop.
  const u=(t-.87)/.115, sweep=.115*2*Math.PI
  const speed=drive.speedRadS/sweep, accel=(drive.speedRadS-prior.speedRadS)/(sweep*drive.dt)
  const acceleration=.006*pitch*Math.abs((1-2*u)*speed**2+u*(1-u)*accel)
  return p.feedResistanceN+p.movingKg*acceleration+3*thread.tensionN
}
// A rejected stroke cannot move cloth, consume thread, or pass through a
// stop. Keep the last accepted geometry and the failed demand for inspection.
function accepted(prior:PressFrame,next:PressFrame) {
  const {failure}=next
  if(!failure)return next
  if(failure==='Feed foot slipped'||failure==='Press ran out of energy'||next.pose.loopFailure)
    return {...prior,failure,drive:{...prior.drive,speedRadS:0},feedLoadN:next.feedLoadN,workMJ:next.workMJ}
  return {...next,drive:{...next.drive,speedRadS:0}}
}

export function createPressTest(mode:Experiment='revised',custom:Partial<StitchSettings>={}) {
  const p=checked(mode,custom), reel=threadSystem(p), dt=p.periodS/p.steps
  const first=penPose(0), wheel=wheelDrive(mode,p)
  let probe=contacts(p,first), dynamics=loopResponse(p)
  let state:PressFrame={mode,drive:wheel.initial,yarnNm:0,cycle:0,completed:0,phase:0,reloads:0,feedMM:0,pose:first,thread:reel.state,pickupMarginMM:null,
    workMJ:0,maxGripLoadN:0,maxSlackMM:0,feedLoadN:0,failure:'',contact:probe(first,dt)}
  let positiveWork=0
  function step():PressFrame {
    if(state.failure || state.completed>=maxPresses) return state
    const {drive,phase,pose,failure}=wheel.advance(state)
    if(!drive.dt) return state={...state,drive,failure}
    if(state.phase===1){probe=contacts(p,first);dynamics=loopResponse(p);positiveWork=0}
    const cycle=state.completed, dt=drive.dt, contact=probe(pose,dt)
    dynamics(pose,phase,state,dt)
    const {freeMM,lockedMM,gripLegs}=yarnRoute(cycle,phase,p.thicknessMM,pose)
    const previous=state.thread
    const thread=reel.step(freeMM/1000,lockedMM/1000,dt,gripLegs)
    // Positive-only thread work. No credit for returned spring energy.
    const draw=freeMM+lockedMM-1000*(previous.pathM+previous.lockedM)
    const strandMJ=Math.max(0,draw)*(thread.tensionN+previous.tensionN)*.5+
      1000*Math.max(0,pose.bendJ-state.pose.bendJ)
    positiveWork+=strandMJ
    const yarnNm=strandMJ*.001*p.steps/(Math.PI*2)
    const outputMJ=positiveWork+1000*(contact[0].workJ+contact[1].workJ)+pose.feed*pitch*p.feedResistanceN
    const workMJ=Math.max(1000*drive.workJ,outputMJ+1000*drive.angleRad*p.frictionNm)
    const next={mode,cycle,phase,completed:cycle,reloads:cycle,pose,contact,thread,drive,yarnNm,
      pickupMarginMM:pose.pickupMarginMM,
      feedLoadN:feedLoad(p,phase,thread,drive,state.drive),workMJ,failure:'',feedMM:pitch*(cycle+pose.feed),
      maxGripLoadN:Math.max(state.maxGripLoadN,thread.loadN),
      maxSlackMM:Math.max(state.maxSlackMM,thread.slackM*1000)}
    next.failure=failure||failed(next,p)
    if (phase>=.865) next.reloads+=Number(!next.failure)
    if(phase===1) next.completed+=Number(!next.failure)
    next.reloads=Math.max(state.reloads,next.reloads)
    state=accepted(state,next)
    return state
  }
  return {step,get state(){return state},settings:p,dt,initialM:reel.initialM}
}
