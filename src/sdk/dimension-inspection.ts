import { dimensionStatus, type SavedDimension } from './annotations'
import type { RevisionRow } from './dimension-revision'

export const quantity=(d:SavedDimension)=>d.feature==='area'?d.areaMM2!:d.angular?d.angleDegrees!:d.distanceMM
export const unitOf=(d:SavedDimension)=>d.feature==='area'?'mm²':d.angular?'°':'mm'

export function limitMargin(d:SavedDimension) {
  const nominal=d.nominalMM2??d.nominalDeg??d.nominalMM
  const tolerance=d.toleranceMM2??d.toleranceDeg??d.toleranceMM
  if (nominal===undefined || tolerance===undefined) return
  const deviation=quantity(d)-nominal
  const margin=tolerance-Math.abs(deviation)
  const solver=!d.feature && !d.angular && d.provenance.source==='brep'?d.provenance.toleranceMetres:null
  return {deviation,margin,unit:unitOf(d),nearSolver:solver!==null && solver>0 && Math.abs(margin)<=solver*1000}
}

export function matchesDimension(d:SavedDimension,query:string,filter:string,names:ReadonlyMap<string,string>) {
  if (filter==='Hidden' ? d.shown : filter && filter!==dimensionStatus(d)) return false
  const fields=[d.title,d.note,d.feature??(d.angular?'angle':'distance'),d.angular?.kind,d.method,
    d.provenance.source==='brep'?'CAD STEP':'mesh',...d.witnesses.flatMap(w=>[w.part,names.get(w.part)])]
  return fields.join(' ').toLowerCase().includes(query.trim().toLowerCase())
}

export function revisionSummary(rows:readonly RevisionRow[]) {
  const stats=rows.map(({before,after})=>{
    const delta=after && quantity(after)-quantity(before)
    return {delta,changed:delta!==undefined && Math.abs(delta)>=.0005,
      outside:!!after && dimensionStatus(after)==='Outside limit',unresolved:!after}
  })
  return {stats,changed:stats.filter(x=>x.changed).length,outside:stats.filter(x=>x.outside).length,
    unresolved:stats.filter(x=>x.unresolved).length}
}
