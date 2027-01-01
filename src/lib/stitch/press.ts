import { contacts, loopResponse } from './response'
import { createFilament, type FilamentState } from '../physics/filament'
import type { fabricProbe } from '../physics/puncture'
import { penPose, pitch, yarnRoute, xA, type Pose } from './path'

/** Values read from the original mesh, checked by tests/pen-geometry.test.ts.
 * All other quantities below are hypotheses for bench testing. */
export const sourcePen=Object.freeze({
  seatMM:.20579, strandMM:.182, openMM:.81837, footGapMM:.145, thicknessMM:.585,
})
export const experiments = {
  revised:'Revised', original:'As drawn', weak:'Weak jaw', loose:'No take-up',
  skid:'Foot slip', misaligned:'Offset jaw', thick:'Thick cloth', short:'Short reel', low:'Light press',
  snag:'Sticky thread',
} as const
export type Experiment=keyof typeof experiments
export const maxPresses=12
export const nominal={
  thicknessMM:.585, padMM:.035, padNPerMM:52, jawMu:.35, offsetMM:0, catcherMM:.17,
  takeUpMM:28, reelMM:1000, brakeNm:.0014, breakN:3, threadNPerM:500, keeperN:.85,
  clampN:3, footMu:.4, feedResistanceN:.3, movingKg:.012,
  inputN:18, travelMM:4, efficiency:.64, periodS:1.2, steps:360,
  supportNm:850, supportDamping:8, slideResistanceN:.045, slideDamping:3.3,
  stiffness:3700, damping:3, ruptureN:1.25, dragN:.19,
}
export type StitchSettings=typeof nominal
const variations:Record<Experiment,Partial<StitchSettings>>={
  revised:{}, original:{padMM:0,takeUpMM:0,clampN:0}, weak:{padNPerMM:16},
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
/** Intersect a straight, tensioned leg running from the hole to the eye
 * with the plane through the pickup seat. Both capture axes must clear. */
export function captureMargin(p:StitchSettings,deflectionMM=0) {
  const {eye,jaw}=penPose(.29)
  const y=-p.thicknessMM-.14-deflectionMM
  const strand=xA+.15+(eye[0]-xA-.15)*(jaw[1]-y)/(eye[1]-y)
  const lateral=p.catcherMM-Math.abs(strand-jaw[0]-p.offsetMM)
  const transverse=sourcePen.openMM/2-p.padMM
  return Math.min(lateral,transverse)-sourcePen.strandMM/2
}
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
function marginAtGrip(phase:number,state:PressFrame,p:StitchSettings,pose:Pose) {
  if(phase<.31) return null
  return state.pickupMarginMM??captureMargin(p,pose.flex[0])
}
function pickupCheck(s:PressFrame) {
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
  if (unseated(s)) return 'Previous loop still open'
  if (f.slip) return 'Thread slipped in jaws'
  if (s.phase>.31 && f.slackM>.0006) return 'Too much slack on return'
  if (s.phase>=.79 && s.phase<.87) return transferCheck(s,p) || checkDrive(s,p)
  return checkDrive(s,p)
}
function feedLoad(p:StitchSettings,t:number,thread:FilamentState) {
  if (t<.87 || t>=.985) return 0
  // Upper bound on pull of the connector and both legs of the held loop.
  const acceleration=.006*pitch*Math.abs(1-2*(t-.87)/.115)/(.115*p.periodS)**2
  return p.feedResistanceN+p.movingKg*acceleration+3*thread.tensionN
}
export function createPressTest(mode:Experiment='revised',custom:Partial<StitchSettings>={}) {
  const p=checked(mode,custom), reel=threadSystem(p), dt=p.periodS/p.steps
  const first=penPose(0)
  let probe=contacts(p,first), dynamics=loopResponse(p)
  let state:PressFrame={mode,cycle:0,completed:0,phase:0,reloads:0,feedMM:0,pose:first,thread:reel.state,pickupMarginMM:null,
    workMJ:0,maxGripLoadN:0,maxSlackMM:0,feedLoadN:0,failure:'',contact:probe(first,dt)}
  let count=0, positiveWork=0
  function step():PressFrame {
    if(state.failure || state.completed>=maxPresses) return state
    if(count && count%p.steps===0){probe=contacts(p,first);dynamics=loopResponse(p);positiveWork=0}
    const cycle=Math.floor(count/p.steps),phase=(count%p.steps+1)/p.steps
    const pose=penPose(phase), contact=probe(pose,dt)
    dynamics(pose,phase,state,dt)
    const {freeMM,lockedMM}=yarnRoute(cycle,phase,p.thicknessMM,pose)
    const previous=state.thread
    const thread=reel.step(freeMM/1000,lockedMM/1000,dt,pose.grip?2:0)
    // Positive-only thread work. No credit for returned spring energy.
    const draw=freeMM+lockedMM-1000*(previous.pathM+previous.lockedM)
    positiveWork+=Math.max(0,draw)*(thread.tensionN+previous.tensionN)*.5
    const workMJ=positiveWork+1000*(contact[0].workJ+contact[1].workJ)+pose.feed*pitch*p.feedResistanceN
    const next={mode,cycle,phase,completed:cycle,reloads:cycle,pose,contact,thread,
      pickupMarginMM:marginAtGrip(phase,state,p,pose),
      feedLoadN:feedLoad(p,phase,thread),workMJ,failure:'',feedMM:pitch*(cycle+pose.feed),
      maxGripLoadN:Math.max(state.maxGripLoadN,thread.loadN),
      maxSlackMM:Math.max(state.maxSlackMM,thread.slackM*1000)}
    next.failure=failed(next,p)
    if (phase>=.865) next.reloads+=Number(!next.failure)
    if(phase===1) next.completed+=Number(!next.failure)
    next.reloads=Math.max(state.reloads,next.reloads)
    // On insufficient static traction retain the last accepted geometry.
    if(next.failure==='Feed foot slipped'){
      state={...state,feedLoadN:next.feedLoadN,failure:next.failure}
      return state
    }
    count++
    state=next
    return state
  }
  return {step,get state(){return state},settings:p,dt,initialM:reel.initialM}
}
