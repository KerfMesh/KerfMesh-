import {balance,type BaseStudy} from './stability'
export type FrictionPair={first:string;second:string;coefficient:number;source:string}
export function supportEnvelope(study:Omit<BaseStudy,'friction'|'forceX'|'forceZ'>,pair:FrictionPair,
 loads:readonly {id:string;forceX:number;forceZ:number}[]){
 if(![pair?.first,pair?.second,pair?.source].every(label=>typeof label==='string'&&label.trim())||
   !Number.isFinite(pair.coefficient)||pair.coefficient<0||pair.coefficient>2)throw Error('Missing friction provenance')
 if(!loads.length||loads.length>128||new Set(loads.map(l=>l.id)).size!==loads.length)throw Error('Invalid load cases')
 return loads.map(({id,forceX,forceZ})=>{
  if(!id)throw Error('Missing case identity')
  const r=balance({...study,friction:pair.coefficient,forceX,forceZ})
  return {id,assumption:{...pair},...r,sliding:r.frictionMargin<0}
 })
}

export type BeamCase={version:1;units:'SI';id:string;spanM:number;restraints:['pin','roller'];uniformNpm:number
 points:{atM:number;downN:number}[];section:{modulusPa:number;inertiaM4:number;source:string}}
/** Static, prismatic Euler-Bernoulli beam. Downward loads and displacements positive.
 * Integrate curvature via midpoint quadrature with support displacements fixed at zero. */
export function beamCase(s:BeamCase,divisions=128){
 const L=s.spanM,w=s.uniformNpm,E=s.section?.modulusPa,I=s.section?.inertiaM4
 if(!s.id||s.units!=='SI'||s.version!==1||s.restraints?.length!==2||s.restraints[0]!=='pin'||s.restraints[1]!=='roller'||
   ![L,w,E,I].every(Number.isFinite)||Math.min(L,E,I)<=0||w<0||!Number.isFinite(E*I)||E*I===0||
   typeof s.section.source!=='string'||!s.section.source.trim()||!Number.isSafeInteger(divisions)||divisions<4||
   divisions>2048||!Array.isArray(s.points)||s.points.length>128)throw Error('Unsupported beam case')
 let load=w*L,moment=w*L*L/2
 for(const p of s.points){
  if(!Number.isFinite(p.atM)||p.atM<0||p.atM>L||!Number.isFinite(p.downN)||p.downN<0)throw Error('Invalid point load')
  load+=p.downN;moment+=p.atM*p.downN
 }
 const rightN=moment/L,leftN=load-rightN
 const bending=(x:number)=>leftN*x-w*x*x/2-s.points.reduce((a,p)=>a+p.downN*Math.max(x-p.atM,0),0)
 function solution(n:number){
  const dx=L/n,rows=[{xM:0,bendingNm:0,downM:0}]
  let slope=0,y=0
  for(let i=0;i<n;i++){
   const x=(i+1)*dx,delta=-bending(x-dx/2)*dx/(E*I)
   y+=dx*(slope+delta/2);slope+=delta
   rows.push({xM:x,bendingNm:bending(x),downM:y})
  }
  for(const row of rows){
   row.downM-=row.xM/L*y
   if(!Number.isFinite(row.downM)||!Number.isFinite(row.bendingNm))throw Error('Beam numeric range exceeded')
  }
  return rows
 }
 const coarse=solution(divisions),rows=solution(divisions*2)
 const differenceM=Math.max(...coarse.map((r,i)=>Math.abs(r.downM-rows[2*i].downM)))
 return {id:s.id,source:s.section.source,leftN,rightN,rows,differenceM,divisions:divisions*2,
  forceResidualN:leftN+rightN-load,momentResidualNm:rightN*L-moment,method:'Linear static bending only'}
}
