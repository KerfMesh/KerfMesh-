import {bendingModes} from './beam-check'
import type {MemberReport} from './member'
import type {FrictionPair} from './loads'

type Limits={source:string;peakPa:number;alternatingPa:number;meanPa:number;cycles:number}
export type TestCase={id:string;totalN:number;horizontalN:number;sliderKg:number;pair:FrictionPair;limits?:Limits}
const positive=(v:number)=>Number.isFinite(v)&&v>0
function validate(c:TestCase){
 const {pair:p,limits:l}=c
 if(![c.id,p.first,p.second,p.source].every(s=>typeof s==='string'&&s.trim()&&s.length<=160))throw Error('Missing pair or case identity.')
 if(![c.totalN,c.horizontalN,p.coefficient].every(x=>Number.isFinite(x)&&x>=0)||!positive(c.sliderKg)||p.coefficient>2)
  throw Error('Invalid load or friction data.')
 if(l&&(!l.source.trim()||![l.peakPa,l.alternatingPa,l.cycles].every(positive)||!Number.isSafeInteger(l.cycles)||!Number.isFinite(l.meanPa)))
  throw Error('Missing strength or cyclic reference.')
}
// A sinusoidal line load projects only onto mode one. Starting from rest,
// generalized F = P*pi/4 and generalized mass = rho*A*L/2.
// q is positive downward. Vertical support forces are positive upward.
function constants(r:MemberReport,totalN:number){
 const L=r.study.spanM,{modulusPa:E,inertiaM4:I}=r.study.section
 const {massPerM,modes}=bendingModes(r)
 const k=Math.PI/L,w=2*Math.PI*modes[0].hz,period=1/modes[0].hz
 const mass=massPerM*L/2,Q=totalN*Math.PI/4,K=E*I*k**4*L/2
 const equilibrium=Q/K,stressPerM=E*(r.input.depthM/2)*k*k
 if(![period,mass,w,K,stressPerM].every(positive)||!Number.isFinite(equilibrium))throw Error('Unsupported mode.')
 return {L,E,I,k,w,period,mass,massPerM,Q,K,equilibrium,stressPerM,totalN}
}
type Setup=ReturnType<typeof constants>
function station(p:Setup,q:number,v:number,t:number){
 const a=(p.Q-p.K*q)/p.mass
 const reactionN=p.E*p.I*p.k**3*q
 const residualN=p.totalN-2*reactionN-2*p.massPerM*a/p.k
 const energyJ=(p.mass*v*v+p.K*q*q)/2-p.Q*q
 const stressPa=q*p.stressPerM
 const exactM=p.equilibrium*(1-Math.cos(p.w*t))
 if(![q,v,a,reactionN,residualN,energyJ,stressPa,exactM].every(Number.isFinite))throw Error('Divergent step.')
 return {t,q,v,a,reactionN,residualN,energyJ,stressPa,exactM}
}
// Constant average acceleration (Newmark beta=1/4, gamma=1/2).
function history(p:Setup,n:number){
 const dt=p.period/n,b=dt*dt/4
 let s=station(p,0,0,0)
 const rows=[s]
 for(let i=1;i<=n;i++){
  const q=(s.q+s.v*dt+b*(s.a+p.Q/p.mass))/(1+b*p.w**2)
  const v=s.v+dt*(s.a+(p.Q-p.K*q)/p.mass)/2
  s=station(p,q,v,i*dt);rows.push(s)
 }
 const max=(fn:(row:typeof s)=>number)=>Math.max(...rows.map(row=>Math.abs(fn(row))))
 return {rows,check:{steps:n,dt,maxErrorM:max(x=>x.q-x.exactM),maxResidualN:max(x=>x.residualN),
  maxEnergyDriftJ:max(x=>x.energyJ),reactionErrorN:max(x=>x.reactionN-p.totalN*(1-Math.cos(p.w*x.t))/2),
  peakPa:max(x=>x.stressPa),stressErrorPa:max(x=>x.stressPa-x.exactM*p.stressPerM)}}
}
// Separate horizontal carriage on a level bearing seat under constant normal load.
// The example adopts equal static and kinetic coefficients. It has no feedback into bending.
function slide(c:TestCase,seconds:number,steps:number){
 const normalN=c.sliderKg*9.80665,limitN=normalN*c.pair.coefficient
 const frictionN=Math.min(limitN,c.horizontalN),a=(c.horizontalN-frictionN)/c.sliderKg
 const dt=seconds/steps
 let v=0,x=0
 for(let i=0;i<steps;i++){x+=dt*v;v+=a*dt}
 const exactM=.5*a*seconds**2
 if(![normalN,limitN,frictionN,a,x,v,exactM].every(Number.isFinite))throw Error('Slider range exceeded.')
 return {steps,normalN,limitN,frictionN,slips:a>0,velocityMps:v,travelM:x,exactM,errorM:Math.abs(x-exactM)}
}
function assessment(peakPa:number,limits?:Limits){
 if(!limits)return {peakPa,staticRatio:null,fatigueRatio:null,reason:'Missing material limits. No strength or life rating.'}
 const meanPa=peakPa/2,alternatingPa=meanPa
 const matched=Math.abs(meanPa-limits.meanPa)<=1e-8*Math.max(1,meanPa)
 const staticRatio=peakPa/limits.peakPa,fatigueRatio=matched?alternatingPa/limits.alternatingPa:null
 if(!Number.isFinite(staticRatio)||fatigueRatio===Infinity)throw Error('Limits outside range.')
 return {peakPa,meanPa,alternatingPa,staticRatio,fatigueRatio,cycles:limits.cycles,
  reason:matched?'Elastic demand ratios for the stated cycle count only.':'No cyclic reference at this mean stress.'}
}
function run(r:MemberReport,c:TestCase){
 validate(c)
 const p=constants(r,c.totalN),steps=[32,64,128,256]
 const studies=steps.map(n=>history(p,n))
 const peakPa=2*p.equilibrium*p.stressPerM
 return {input:structuredClone(c),periodS:p.period,modeHz:p.w/(2*Math.PI),analyticalPeakM:2*p.equilibrium,
  history:studies.at(-1)!.rows,levels:studies.map(({check})=>({...check,demand:assessment(check.peakPa,c.limits)})),slider:steps.map(n=>slide(c,p.period,n)),
  strength:assessment(peakPa,c.limits),reactionPeakN:c.totalN}
}
export function responseCases(r:MemberReport,cases:TestCase[]){
 if(!cases.length||cases.length>16||new Set(cases.map(c=>c.id)).size!==cases.length)throw Error('Check load cases.')
 if(r.study.restraints.join('/')!=='pin/roller')throw Error('Expected pin and roller.')
 return {version:1,solver:'Pinned beam step response 1',document:r.input.id,units:'SI',material:r.material,
  bearings:['Pin at x=0','Roller at x=L'],geometry:null,
  boundary:'Uniform elastic beam, zero initial conditions, no damping. Step line load Pπ sin(πx/L)/(2L). Separate constant-load friction test.',
  limitations:'No collision, earthquake, contact coupling, durability prediction or design approval.',
  cases:cases.map(c=>run(r,c))}
}
export function referenceCases(r:MemberReport){
 const pair={first:'Test shoe',second:'Test seat',source:'Illustrative pair 1',coefficient:.2}
 return responseCases(r,[{id:'Half load',totalN:r.forceN/2,horizontalN:10,sliderKg:10,pair},
  {id:'Full load',totalN:r.forceN,horizontalN:30,sliderKg:10,pair}])
}
