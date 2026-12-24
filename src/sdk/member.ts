import {beamCase,type BeamCase} from './loads'

export type MaterialCard={
 schema:1;name:string;revision:string;source:string;basis:'example'|'user'
 density:{value:number;unit:'kg/m³'|'lb/ft³'}
 modulus:{value:number;unit:'Pa'|'MPa'|'GPa'|'psi'}
}
const positive=(n:number)=>Number.isFinite(n)&&n>0
function scaled(property:{value:number;unit:string},units:Record<string,number>){
 if(!positive(property?.value)||typeof property.unit!=='string'||!Object.hasOwn(units,property.unit))
  throw Error('Missing material data or unsupported units.')
 const result=property.value*units[property.unit]
 if(!positive(result))throw Error('Material conversion out of range.')
 return result
}
function label(s:string){return typeof s==='string'&&s.trim()&&s.length<=160&&!/[\x00-\x1f\x7f]/.test(s)}
export function normalizeMaterial(input:MaterialCard){
 const card=structuredClone(input)
 if(card?.schema!==1||![card.name,card.revision,card.source].every(label)||!['user','example'].includes(card.basis))
  throw Error('Supply a material name, source and revision.')
 const densityKgM3=scaled(card.density,{'kg/m³':1,'lb/ft³':.45359237/.3048**3})
 const modulusPa=scaled(card.modulus,{Pa:1,MPa:1e6,GPa:1e9,psi:.45359237*9.80665/.0254**2})
 return {card,densityKgM3,modulusPa,verification:'Unverified' as const}
}
export type MemberInput={
 id:string;spanM:number;breadthM:number;depthM:number;card:MaterialCard
 selfWeight:boolean;uniformNpm:number;points:BeamCase['points']
 seatsM2?:[number,number]
}
function geometry(input:MemberInput){
 const {breadthM:b,depthM:h,spanM:L,uniformNpm:w,seatsM2}=input
 const areaM2=b*h,inertiaM4=b*h**3/12
 if(![b,h,L,areaM2,inertiaM4].every(positive)||typeof input.selfWeight!=='boolean'||!Number.isFinite(w)||w<0)
  throw Error('Invalid rectangular member or load.')
 if(seatsM2!==undefined&&(!Array.isArray(seatsM2)||seatsM2.length!==2||!seatsM2.every(positive)))
  throw Error('Both seat areas are required.')
 return {areaM2,inertiaM4}
}
export function memberCase(input:MemberInput){
 const {id,spanM,points}=input
 if(!label(id))throw Error('Missing case ID.')
 const {areaM2,inertiaM4}=geometry(input)
 const material=normalizeMaterial(input.card)
 const massKg=areaM2*spanM*material.densityKgM3
 if(!positive(massKg))throw Error('Member mass out of range.')
 const selfNpm=input.selfWeight?massKg*9.80665/spanM:0
 const study:BeamCase={id,version:1,units:'SI',restraints:['pin','roller'],spanM,
  uniformNpm:selfNpm+input.uniformNpm,points:structuredClone(points),
  section:{inertiaM4,modulusPa:material.modulusPa,source:material.card.source}}
 return {material,massKg,selfNpm,areaM2,study}
}

// Evaluate point loads from the nearer support by mirror symmetry. This avoids
// cancellation near the ends of a span. Downward displacement is positive.
function displacement(s:BeamCase,x:number){
 const L=s.spanM,w=s.uniformNpm
 let y=w*x*(L-x)*(L*L+x*(L-x))/24
 let slope=w*(L-2*x)*(L*L+2*x*(L-x))/24
 for(const {atM:a,downN:P} of s.points){
  const left=x<=a,u=left?x:L-x,b=left?L-a:a
  const factor=P*b/(6*L)
  y+=factor*u*((L-b)*(L+b)-u*u)
  slope+=factor*(left?1:-1)*((L-b)*(L+b)-3*u*u)
 }
 const EI=s.section.modulusPa*s.section.inertiaM4
 return {downM:y/EI,slope:slope/EI}
}
function peakPosition(s:BeamCase){
 let lo=0,hi=s.spanM
 if(displacement(s,0).slope===0)return 0
 for(let i=0;i<56;i++){
  const x=(lo+hi)/2
  if(displacement(s,x).slope>0)lo=x
  else hi=x
 }
 return (lo+hi)/2
}
function station(s:BeamCase,leftN:number,rightN:number,xM:number){
 const w=s.uniformNpm
 let beforeN=leftN-w*xM,jump=0,bendingNm=w*xM*(s.spanM-xM)/2
 for(const {atM:a,downN:P} of s.points){
  if(a<xM)beforeN-=P
  if(a===xM)jump+=P
  bendingNm+=P*Math.min(xM,a)*(s.spanM-Math.max(xM,a))/s.spanM
 }
 const afterN=xM===s.spanM?0:beforeN-jump
 if(xM===0)beforeN=0
 if(xM===s.spanM)beforeN=jump-rightN
 return {xM,beforeN,afterN,bendingNm,...displacement(s,xM)}
}
type Station=ReturnType<typeof station>
function critical(s:BeamCase,left:number,right:number){
 const L=s.spanM,sites=[...new Set([0,L,...s.points.map(p=>p.atM)])].sort((a,b)=>a-b)
 const run=(x:number)=>station(s,left,right,x)
 const points=sites.map(run)
 const peaks:Station[]=[]
 if(s.uniformNpm>0)for(const [i,p] of points.entries()){
  const x=p.xM+p.afterN/s.uniformNpm
  if(x>p.xM&&x<sites[i+1])peaks.push(run(x))
 }
 const bending=[...points,...peaks].reduce((a,b)=>a.bendingNm>=b.bendingNm?a:b)
 const sag=run(peakPosition(s))
 const shearN=Math.max(...points.flatMap(p=>[Math.abs(p.beforeN),Math.abs(p.afterN)]))
 const grid=Array.from({length:65},(_,i)=>i/64*L)
 const rows=[...new Set([...grid,...sites,bending.xM,sag.xM])].sort((a,b)=>a-b).map(run)
 return {bending,sag,shearN,rows}
}
function assertFinite(data:number[]){
 if(!data.every(Number.isFinite))throw Error('Member response outside numeric range.')
}
/** Small-displacement, constant EI, two ideal end supports. No capacity model. */
export function analyzeMember(input:MemberInput){
 const {study:s,areaM2,...meta}=memberCase(input)
 const {leftN,rightN,differenceM,forceResidualN,momentResidualNm,rows}=beamCase(s,64)
 const result=critical(s,leftN,rightN)
 const flexurePa=result.bending.bendingNm*input.depthM/(2*s.section.inertiaM4)
 const shearPa=1.5*result.shearN/areaM2
 const reactionsN=[leftN,rightN]
 const bearingPa=input.seatsM2?reactionsN.map((n,i)=>n/input.seatsM2![i]):null
 const forceN=leftN+rightN
 const resultantM=forceN?rightN/forceN*s.spanM:null
 const gridErrorM=Math.max(...rows.map(r=>Math.abs(displacement(s,r.xM).downM-r.downM)))
 const slenderness=s.spanM/input.depthM,sagRatio=result.sag.downM/s.spanM
 assertFinite([flexurePa,shearPa,...bearingPa??[],forceN,resultantM??0,gridErrorM,slenderness,sagRatio,differenceM,
  forceResidualN,momentResidualNm,...result.rows.flatMap(p=>Object.values(p))])
 return {solver:'KerfMesh rectangular member 1',units:'SI',input:structuredClone(input),study:s,areaM2,...meta,
  ...result,flexurePa,shearPa,bearingPa,reactionsN,resultantM,forceN,slenderness,sagRatio,
  diagnostics:{gridErrorM,differenceM,forceResidualN,momentResidualNm},
  limitations:'Ideal supports and linear bending. No material verification, connection design, strength, fatigue or safety rating.'}
}
export type MemberReport=ReturnType<typeof analyzeMember>
