import type { Part } from './contracts'
import type { Recheck, RevisionQuery, RevisionResult } from './geometry/feature-link'
import { occurrence, saveFeature, dimensionText, type SavedDimension } from './annotations'

export type RevisionRow={before:SavedDimension;after?:SavedDimension;reason?:string}
type Check=(query:RevisionQuery,signal:AbortSignal)=>Promise<RevisionResult[]>

/** Build proposals without modifying either list. Never reuse coordinates from the old model. */
export async function proposeDimensions(parts:readonly Part[],rows:SavedDimension[],signal:AbortSignal,check:Check) {
  signal.throwIfAborted()
  const byId=new Map(parts.map(p=>[p.id,p]))
  const groups=new Map<Part,{row:RevisionRow;query:Recheck}[]>()
  const proposals:RevisionRow[]=rows.map(before=>({before}))
  for (const row of proposals) {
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
