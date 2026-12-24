import type {DistanceWitness} from './contracts'
export type PickReport={version:1;backend:string;display:string;pixelRatio:number;pair:[DistanceWitness,DistanceWitness]}
function valid(p:PickReport){
 if(p.version!==1||!Array.isArray(p.pair)||p.pair.length!==2||!Number.isFinite(p.pixelRatio)||p.pixelRatio<=0||
    typeof p.backend!=='string'||typeof p.display!=='string')throw Error('Invalid report')
 p.pair.forEach(checkPoint)
}
function checkPoint(w:DistanceWitness){
  if(!w.part||typeof w.part!=='string'||!Array.isArray(w.pointM)||w.pointM.length!==3||
     !w.pointM.every(n=>Number.isFinite(n)&&Math.abs(n)<=1e6))throw Error('Invalid endpoint')
}
export function comparePicks(a:PickReport,b:PickReport){
 valid(a);valid(b)
 const offsets=(reverse:boolean)=>a.pair.map((p,i)=>{
  const q=b.pair[reverse?1-i:i]
  return p.part===q.part?Math.hypot(...p.pointM.map((v,k)=>v-q.pointM[k])):Infinity
 })
 const direct=Math.max(...offsets(false)),other=Math.max(...offsets(true))
 if(!Number.isFinite(Math.min(direct,other)))throw Error('Different occurrences. Check the document and selection.')
 return {maxDeviationM:Math.min(direct,other),reversed:other<direct,sameDisplay:a.display===b.display,sameBackend:a.backend===b.backend}
}
