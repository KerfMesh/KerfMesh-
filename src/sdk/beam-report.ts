import {referenceCases} from './response'
export {responseCases,type TestCase} from './response'
import {stressField} from './beam-field'
export {stressField,materialRecord,nominalSteel} from './beam-field'
import {convergence} from './beam-check'
export {bendingModes,convergence} from './beam-check'
import {analyzeMember,type MemberInput} from './member'
import {beamCase,type BeamCase} from './loads'
export type BeamRequest={revision:number;material:{name:string;version:string;densityKgM3:number;areaM2:number};study:BeamCase}
const positive=(n:number)=>Number.isFinite(n)&&n>0
export type BeamJob=BeamRequest|{revision:number;member:MemberInput;refine?:boolean}
function resolveJob(job:BeamJob){
 if(!('member' in job))return {...job,analysis:undefined}
 const analysis=analyzeMember(job.member)
 const {card,densityKgM3}=analysis.material
 return {revision:job.revision,analysis,study:analysis.study,
  material:{name:card.name,version:card.revision,densityKgM3,areaM2:analysis.areaM2}}
}
function details(job:BeamJob,analysis?:ReturnType<typeof analyzeMember>){
 if(!analysis||!('refine' in job)||job.refine!==true)return {}
 return {transient:referenceCases(analysis),refinement:convergence(analysis),stress:stressField(analysis)}
}
export function beamReport(input:BeamJob){
 const {material:m,study:s,revision,analysis}=resolveJob(structuredClone(input))
 if(!Number.isSafeInteger(revision)||revision<0||!m.name.trim()||!m.version.trim()||!positive(m.densityKgM3)||!positive(m.areaM2))
  throw Error('Missing material or revision')
 const r=beamCase(s,128)
 const {modulusPa:E,inertiaM4:I}=s.section
 const firstHz=Math.PI/(2*s.spanM**2)*Math.sqrt(E*I/(m.densityKgM3*m.areaM2))
 if(!positive(firstHz))throw Error('Unsupported vibration model')
 const peakM=Math.max(...r.rows.map(row=>Math.abs(row.downM)))
 const bands=r.rows.filter((_,i)=>i%8===0).map(row=>({...row,relative:peakM?Math.abs(row.downM)/peakM:0}))
 return {version:1,revision,...details(input,analysis),material:m,study:s,analysis,solver:'KerfMesh beam 1',mode:'Simply supported uniform bare beam without added masses',
  firstHz,peakM,bands,units:'SI',equilibrium:{forceN:r.forceResidualN,momentNm:r.momentResidualNm},
  reactionsN:[r.leftN,r.rightN],refinementM:r.differenceM,intervals:r.divisions,
  limitations:'Linear static bending and a separate first natural frequency estimate. No strength, fatigue or safety rating.'}
}
export type BeamReport=ReturnType<typeof beamReport>
export function bearingStudy(reactionsN:readonly number[],areasM2:readonly number[]){
 if(reactionsN.length!==2||areasM2.length!==2||!areasM2.every(positive)||!reactionsN.every(Number.isFinite))throw Error('Invalid restraint data')
 return reactionsN.map((n,i)=>{
  const meanPa=n/areasM2[i]
  if(!Number.isFinite(meanPa))throw Error('Bearing range exceeded')
  return n<0?{contact:false,meanPa:null}:{contact:true,meanPa}
 })
}
const bounded=(rows:readonly unknown[])=>rows.length>0&&rows.length<=32
export function conduction(layers:readonly {thicknessM:number;conductivityWmK:number;source:string}[],areaM2:number,deltaK:number){
 if(!bounded(layers)||!positive(areaM2)||!Number.isFinite(deltaK))throw Error('Invalid thermal case')
 let resistance=0
 for(const l of layers){
  if(!positive(l.thicknessM)||!positive(l.conductivityWmK)||!l.source.trim())throw Error('Incomplete layer data')
  resistance+=l.thicknessM/l.conductivityWmK
 }
 const watts=areaM2*deltaK/resistance
 if(!positive(resistance)||!Number.isFinite(watts))throw Error('Thermal range exceeded')
 return {watts,resistanceM2KW:resistance,sources:layers.map(l=>l.source),method:'1D steady conduction, no surface films'}
}
