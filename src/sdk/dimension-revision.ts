import type { Part, Reading } from './contracts'
import type { Recheck, RevisionQuery, RevisionResult } from './geometry/feature-link'
import type { PairQuery, PairAnswer } from './geometry/pair-link'
import { meshProvenance } from './kernel'
import { cell, dimensionStatus, occurrence, saveDimension, saveFeature, dimensionText, type SavedDimension } from './annotations'

export type RevisionRow={before:SavedDimension;after?:SavedDimension;reason?:string;manual?:boolean;cadLabels?:string[]}

/** Read a display name from the recorded occurrence, even if the part has since been removed. */
export function referenceName(d:SavedDimension,index:0|1) {
  const id=d.witnesses[index].part
  const record=d.pair?.[index]??d.link
  if (record) {
    try {
      const fields:unknown=JSON.parse(record.occurrence)
      if (Array.isArray(fields) && fields[0]===id && typeof fields[1]==='string' && fields[1] && fields[1]!==id)
        return fields[1]+' ('+id+')'
    } catch { /* Opaque references fall back to the recorded part ID. */ }
  }
  return id
}

/** Repair is a new measurement, never an edit of old coordinates or signatures. */
export function repairIssue(before:SavedDimension,reading:Reading,sectioned=false) {
  if (sectioned || before.sectioned) return 'Turn off Section and pick on the full mesh.'
  if (before.provenance.source!=='mesh' || !(before.link || before.pair))
    return 'Only linked mesh dimensions can be repaired.'
  if (reading.calculating) return 'Calculating…'
  if (reading.error || reading.unavailable) return reading.error || reading.unavailable
  if (reading.single?.kernel || reading.provenance?.source==='brep') return 'Use mesh picks for this repair.'
  if (before.feature) {
    if (reading.witnesses || !reading.single?.choices.some(c=>c.kind===before.feature))
      return 'Pick one feature for '+before.feature+'.'
    if (!reading.single.link) return 'This feature has no reusable mesh reference.'
  } else {
    const pair=before.pair
    if (!pair || !reading.witnesses) return 'Pick both features in order.'
    if (!reading.pairLinks) return 'Both picks need reusable mesh references.'
    if (pair.some((anchor,i)=>anchor.snap!==reading.pairLinks![i].snap)) return 'Clear and repeat the original snap types in order.'
    if ((reading.method??'minimum')!==before.method) return 'Select the original distance method.'
    if (before.angular && reading.angleReference?.kind!==before.angular.kind) return 'Match the original angle type.'
  }
}

export function proposeRepair(parts:readonly Part[],before:SavedDimension,reading:Reading,sectioned=false):RevisionRow {
  const issue=repairIssue(before,reading,sectioned)
  if (issue) throw Error(issue)
  const text=dimensionText(before)
  const updated=before.feature ? saveFeature(parts,reading,before.feature,text)
    : saveDimension(parts,reading,text,false,before.angular?'angle':'distance')
  if (!updated.pair && !updated.link) throw Error('Replacement could not be linked to this model.')
  return {before,after:{...updated,shown:before.shown},manual:true}
}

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
    if (row.before.provenance.source==='brep') {
      row.reason='Pick replacement CAD faces on the current revision.'
      continue
    }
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

/** Export the entire review, including unresolved rows. Selection is a draft, never an approval. */
export function revisionCSV(rows:readonly RevisionRow[],selected:readonly number[]) {
  const value=(d:SavedDimension)=>d.feature==='area'?d.areaMM2!:d.angular?d.angleDegrees!:d.distanceMM
  const parts=(d:SavedDimension)=>d.feature?d.witnesses[0].part:d.witnesses.map(w=>w.part).join(' / ')
  const header='No,Title,Quantity,Unit,Recorded,Current,Change,Nominal,Tolerance +/-,Previous result,Current result,Selection,Match,Original parts,Current parts,Current CAD faces,Source,Kernel,Previous solver tolerance m,Current solver tolerance m,Reason,Note'
  const lines=rows.map(({before:d,after,reason,manual,cadLabels},i)=>{
    const p=d.provenance
    return [i+1,d.title,d.feature??d.angular?.kind??d.method,d.feature==='area'?'mm²':d.angular?'deg':'mm',
      value(d),after && value(after),after && value(after)-value(d),d.nominalMM2??d.nominalDeg??d.nominalMM,
      d.toleranceMM2??d.toleranceDeg??d.toleranceMM,dimensionStatus(d),after && dimensionStatus(after),
      !after?'Unavailable':selected.includes(i)?'Selected':'Unchecked',!after?'Unresolved':manual?'Manual':'Proposed',
      parts(d),after && parts(after),cadLabels?.join(' / '),p.source,p.source==='brep'?p.kernel:undefined,
      p.toleranceMetres??undefined,after?.provenance.toleranceMetres??undefined,reason,d.note].map(cell).join(',')
  })
  return [header,...lines].join('\r\n')+'\r\n'
}
