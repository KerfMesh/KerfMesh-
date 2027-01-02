/**
 * Assumed example values only. Replace with measurements on the installed thread,
 * guide, two jaw faces and reel. SI units throughout. Stiffnesses are N/m.
 * The take-up spring is referred to the length of route stored by a moving pulley.
 */
export const filamentDefaults = Object.freeze({
  radiusM: .007, inertiaKgM2: 1.5e-7, brakeNm: .0014, dampingNsM: .30,
  takeUpCapacityM: .028, preloadN: .07, takeUpRateNm: 14, stiffnessNm: 500,
  guideMu: .12, wrapRad: 1.57, jawMu: .35, jawNormalN: 1.2,
  breakN: 3, supplyM: 1,
})
export type FilamentSettings = { readonly [K in keyof typeof filamentDefaults]: number }
export interface FilamentState {
  readonly timeS:number
  readonly pathM:number
  readonly lockedM:number
  /** Additional relaxed length withdrawn since initialization. No rewinding. */
  readonly paidM:number
  /** Signed net length transported from reel to tip through the guide. */
  readonly guideM:number
  readonly speedMps:number
  readonly takeUpM:number
  readonly strokeM:number
  readonly slackM:number
  readonly extensionM:number
  readonly spoolN:number
  readonly tensionN:number
  /** Largest sampled tip tension since initialization. */
  readonly peakN:number
  readonly loadN:number
  readonly gripN:number
  /** Demanded grip exceeds the two-face Coulomb limit. Caller releases or stops. */
  readonly slip:boolean
  /** Terminal threshold crossing. The failed state retains the forces at failure. */
  readonly broken:boolean
  readonly empty:boolean
}

function checkSettings(p:FilamentSettings) {
  for (const key of Object.keys(filamentDefaults) as (keyof FilamentSettings)[]) {
    const value=p[key]
    if (!Number.isFinite(value) || value<0 || value>1e9) throw Error('Invalid filament setting: '+key)
  }
  if (p.radiusM<1e-6 || p.inertiaKgM2<1e-16 || p.stiffnessNm<1e-6 ||
      p.breakN<=0 || p.guideMu*p.wrapRad>30) throw Error('Filament parameters outside model range')
}

function length(value:number) {
  if (!Number.isFinite(value) || value<0 || value>1e6) throw Error('Invalid filament length')
  return value
}

function checkStep(dtS:number, gripLegs:number) {
  if (!(Number.isFinite(dtS) && dtS>=1e-8 && dtS<=1)) throw Error('Invalid filament time step')
  if (!Number.isFinite(gripLegs) || gripLegs<0 || gripLegs>2) throw Error('Invalid grip multiplier')
}

/** Invert D = compliance*T + released, with no compression. The massless
 * take-up starts full, moves against its spring, then reaches a hard stop. */
function force(p:FilamentSettings, demand:number, compliance:number) {
  if (demand<=0) return 0
  const {preloadN:f, takeUpRateNm:k, takeUpCapacityM:b}=p
  if (demand<=compliance*f) return demand/compliance
  if (demand>=b+compliance*(f+k*b)) return (demand-b)/compliance
  return (f+k*demand)/(1+k*compliance)
}

/** Equal series compliances on each side of a massless guide. The thread
 * sticks until either tension ratio reaches exp(mu*wrap). During sliding,
 * solve both spring elongations together with the active ratio constraint. */
function guide(p:FilamentSettings) {
  const compliance=.5/p.stiffnessNm
  const ratio=Math.exp(p.guideMu*p.wrapRad)
  function transfer(up:number, down:number) {
    const reelN=force(p,up,compliance), tipN=Math.max(0,down/compliance)
    if (tipN>reelN*ratio) return ratio
    if (reelN>tipN*ratio) return 1/ratio
    return 0
  }
  function pull(up:number, down:number) {
    const r=transfer(up,down)
    return r ? force(p,up+down,compliance*(1+r)) : force(p,up,compliance)
  }
  function resolve(up:number, down:number) {
    const r=transfer(up,down), spoolN=pull(up,down)
    const tensionN=r ? r*spoolN : Math.max(0,down/compliance)
    // With excess length keep the transfer nearest the previous contact point.
    const moved=up+down<0 ? Math.max(down,Math.min(0,-up)) : down-compliance*tensionN
    const released=Math.max(0,Math.min(p.takeUpCapacityM,up+moved-compliance*spoolN))
    return {spoolN,tensionN,moved,takeUpM:p.takeUpCapacityM-released,strokeM:released/2,
      extensionM:compliance*(spoolN+tensionN),slackM:Math.max(0,-up-down)}
  }
  return {pull,resolve,initial:compliance*p.preloadN}
}

/** Backward Euler on the rim, v >= 0. Inertia/radius² is equivalent mass.
 * The residual is strictly increasing, even when the guide changes direction.
 * Fixed iteration count bounds cost independently of stiff thread parameters. */
function reel(p:FilamentSettings, pull:(up:number,down:number)=>number) {
  const mass=p.inertiaKgM2/p.radiusM**2, brake=p.brakeNm/p.radiusM
  return (state:FilamentState, up:number, down:number, dt:number) => {
    const impulse=mass*state.speedMps-dt*brake
    const resistance=mass+dt*p.dampingNsM
    const freeSpeed=(impulse+dt*pull(up,down))/resistance
    if (freeSpeed<=0 || state.empty) return 0
    let lo=0, hi=Math.min(freeSpeed,(p.supplyM-state.paidM)/dt)
    const residual=(v:number)=>v*resistance-impulse-dt*pull(up-dt*v,down)
    if (residual(hi)<=0) return hi
    for (let i=0;i<48;i++) {
      const mid=(lo+hi)/2
      if (residual(mid)>0) hi=mid
      else lo=mid
    }
    return (lo+hi)/2
  }
}

/** One-dimensional, fixed-radius reel, linear lumped elasticity, dry brake,
 * spring take-up and capstan friction. The caller supplies the actual free
 * route excluding the take-up and the accumulated relaxed length locked into
 * the work. Supports independent streams of immutable samples at fixed dt.
 * Geometric capture, cloth tearing and thread entanglement require separate checks. */
export function createFilament(initialPathM:number, tuning:Partial<FilamentSettings>={}) {
  const settings=Object.freeze({...filamentDefaults,...tuning})
  checkSettings(settings)
  const g=guide(settings), speed=reel(settings,g.pull)
  const initialM=length(initialPathM)+settings.takeUpCapacityM-2*g.initial
  if (initialM<=0) throw Error('Insufficient thread length for preload')
  const gripN=2*settings.jawMu*settings.jawNormalN
  let state:FilamentState=Object.freeze({
    timeS:0,pathM:initialPathM,lockedM:0,paidM:0,guideM:0,speedMps:0,
    takeUpM:settings.takeUpCapacityM,strokeM:0,slackM:0,extensionM:2*g.initial,
    spoolN:settings.preloadN,tensionN:settings.preloadN,peakN:settings.preloadN,
    gripN,loadN:0,slip:false,broken:settings.preloadN>=settings.breakN,empty:settings.supplyM===0,
  })
  /** gripLegs is the resultant force multiplier (two for parallel folded legs).
   * Supply a value of zero for an open jaw. Stop or change the path on slip. */
  function step(pathM:number, lockedM:number, dtS:number, gripLegs=0):FilamentState {
    checkStep(dtS,gripLegs)
    if (length(lockedM)<state.lockedM) throw Error('Locked filament cannot be withdrawn')
    const down=length(pathM)-initialPathM+lockedM-state.guideM+g.initial
    if (state.broken) return state
    const up=state.guideM-state.paidM+g.initial
    const v=speed(state,up,down,dtS)
    const empty=v>=(settings.supplyM-state.paidM)/dtS
    const paidM=empty ? settings.supplyM : state.paidM+v*dtS
    const {moved,...result}=g.resolve(up-(paidM-state.paidM),down)
    const loadN=result.tensionN*gripLegs
    const broken=Math.max(result.spoolN,result.tensionN)>=settings.breakN
    state=Object.freeze({...result,timeS:state.timeS+dtS,paidM,pathM,lockedM,
      guideM:state.guideM+moved,speedMps:empty ? 0 : v,peakN:Math.max(state.peakN,result.tensionN),
      gripN,loadN,slip:loadN>gripN,broken,empty})
    return state
  }
  return {settings,initialM,get state(){return state},step}
}

export { solveFold, type FoldSpan } from './strand'
