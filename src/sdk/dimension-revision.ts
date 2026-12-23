import type { Part } from './contracts'
import type { Recheck, RevisionQuery, RevisionResult } from './geometry/feature-link'
import type { PairQuery, PairAnswer } from './geometry/pair-link'
import { meshProvenance } from './kernel'
import { occurrence, saveDimension, saveFeature, dimensionText, type SavedDimension } from './annotations'

export type RevisionRow={before:SavedDimension;after?:SavedDimension;reason?:string}
type Check=(query:RevisionQuery,signal:AbortSignal)=>Promise<RevisionResult[]>

type PairCheck=(query:PairQuery,signal:AbortSignal)=>Promise<PairAnswer>

async function revisePair(before:SavedDimension,byId:Map<string,Part>,signal:AbortSignal,check?:PairCheck):Promise<RevisionRow> {
  const {pair,method,witnesses}=before
  if (!pair || !check) return {before,reason:'Pair review unavailable.'}
  const [a,b]=witnesses.map(w=>byId.get(w.part))
  if (!a || !b || occurrence(a)!==pair[0].occurrence || occurrence(b)!==pair[1].occurrence)
    return {before,reason:'Part or assembly path changed.'}
  if (a.positions.length>900000 || b.positions.length>900000)
    return {before,reason:'Part exceeds the 100,000 triangle limit.'}
  const result=await check({pair,method,positions:[a.positions,b.positions]},signal)
  signal.throwIfAborted()
  if ('reason' in result) return {before,reason:result.reason}
  const {ends,extended,angle,angleReference,triangle}=result
  if (before.angular && angleReference?.kind!==before.angular.kind)
    return {before,reason:'Original angular reference is unavailable.'}
  const [x,y]=ends
  const mm=Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])*1000
  const updated=saveDimension([a,b],{markers:[],method,mm,angle,angleReference,extended,pairLinks:pair,
    provenance:meshProvenance,triangle:triangle && {...triangle,screen:{x:0,y:0}},
    witnesses:[{part:a.id,pointM:x},{part:b.id,pointM:y}]},dimensionText(before),false,before.angular?'angle':'distance')
  return {before,after:{...updated,shown:before.shown}}
}

/** Build proposals without modifying either list. Never reuse coordinates from the old model. */
export async function proposeDimensions(parts:readonly Part[],rows:SavedDimension[],signal:AbortSignal,check:Check,checkPair?:PairCheck) {
  signal.throwIfAborted()
  const byId=new Map(parts.map(p=>[p.id,p]))
  const groups=new Map<Part,{row:RevisionRow;query:Recheck}[]>()
  const proposals:RevisionRow[]=rows.map(before=>({before}))
  for (const row of proposals) {
    if (row.before.pair) {
      signal.throwIfAborted()
      Object.assign(row,await revisePair(row.before,byId,signal,checkPair))
      continue
    }
    const {link,feature,witnesses}=row.before
    const part=byId.get(witnesses[0].part)
    if (!link || !feature) row.reason='Snapshot only. Pick this feature again.'
    else if (!part || occurrence(part)!==link.occurrence) row.reason='Part or assembly path changed.'
    else if (part.positions.length>900_000) row.reason='Part exceeds the 100,000 triangle limit.'
    else {
      const batch=groups.get(part)??[]
      batch.push({row,query:{kind:feature,link}})
      groups.set(part,batch)
    }
  }
  for (const [part,batch] of groups) {
    signal.throwIfAborted()
    const answers=await check({positions:part.positions,revision:batch.map(item=>item.query)},signal)
    signal.throwIfAborted()
    if (answers.length!==batch.length) throw Error('Incomplete remeasurement. No changes applied.')
    answers.forEach((answer,i)=>{
      const {row,query}=batch[i]
      if ('reason' in answer) row.reason=answer.reason
      else {
        const single={part:part.id,choices:answer.choices,link:query.link}
        const updated=saveFeature([part],{markers:[],single},query.kind,dimensionText(row.before))
        row.after={...updated,shown:row.before.shown}
      }
    })
  }
  return proposals
}
