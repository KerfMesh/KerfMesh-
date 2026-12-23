import type { Reading } from './contracts'
import type { BRepSession } from './kernel'
import type { RevisionRow } from './dimension-revision'
import { dimensionText, saveDimension, saveFeature, type SavedDimension } from './annotations'
import { cadFeatureReading, cadPairReading } from './cad-reading'

export function cadRepairBlock(d:SavedDimension,model?:BRepSession) {
  if (d.provenance.source!=='brep') return 'Choose a native CAD measurement.'
  if (d.sectioned || d.method!=='minimum' || d.extended || d.triangle ||
      (d.angular && !['planes','axes','axis-plane'].includes(d.angular.kind)))
    return 'This reading cannot be reproduced on full CAD faces.'
  if (!model?.parts.length) return 'Open the revised STEP model to repair CAD readings.'
  if (model.kernelName!==d.provenance.kernel) return 'The CAD kernel or version differs from the original.'
}

export function cadRepairIssue(d:SavedDimension,r:Reading,sectioned=false) {
  if (sectioned || d.sectioned) return 'Turn off Section to pick full CAD faces.'
  if (d.provenance.source!=='brep') return 'Choose a native CAD measurement.'
  if (r.error || r.unavailable) return r.error || r.unavailable
  if (r.calculating) return 'Calculating…'
  const faces=r.cadFaces
  if (d.feature) {
    if (faces?.length!==1 || !r.single?.kernel || r.witnesses || !r.features?.[0]?.anchor ||
        !r.single.choices.some(item=>item.kind===d.feature)) return 'Pick one CAD face supporting '+d.feature+'.'
    if (r.single.kernel!==d.provenance.kernel) return 'The CAD kernel changed.'
  } else {
    if (faces?.length!==2 || !r.witnesses || r.provenance?.source!=='brep' ||
        (r.method??'minimum')!=='minimum') return 'Pick two CAD faces in order.'
    const [a,b]=faces
    if (a.partId===b.partId && a.faceId===b.faceId) return 'Pick two different CAD faces.'
    if (d.angular && (r.angleReference?.kind!==d.angular.kind || r.comparison?.angleRad===undefined))
      return 'Match the original angle type.'
    if (r.provenance.kernel!==d.provenance.kernel) return 'The CAD kernel changed.'
    const t=r.provenance.toleranceMetres
    if (!Number.isFinite(t) || t<0) return 'Invalid kernel distance tolerance.'
  }
}

/** Resolve the picks again in the active session. Never trust a serialized face ID or cached value. */
export async function proposeCadRepair(model:BRepSession,before:SavedDimension,reading:Reading,
    signal:AbortSignal,sectioned=false):Promise<RevisionRow> {
  signal.throwIfAborted()
  const issue=cadRepairBlock(before,model) || cadRepairIssue(before,reading,sectioned)
  if (issue) throw Error(issue)
  const [a,b]=reading.cadFaces!
  const fresh=before.feature
    ? await cadFeatureReading(model,a,[...reading.features![0].anchor],signal)
    : await cadPairReading(model,a,b,signal)
  signal.throwIfAborted()
  const problem=cadRepairIssue(before,fresh)
  if (problem) throw Error(problem)
  const text=dimensionText(before)
  const updated=before.feature ? saveFeature(model.parts,fresh,before.feature,text)
    : saveDimension(model.parts,fresh,text,false,before.angular?'angle':'distance')
  const labels=fresh.cadFaces!.map(ref=>{
    const part=model.parts.find(p=>p.id===ref.partId)!
    return part.name+' ('+part.id+') · '+ref.faceId
  })
  return {before,after:{...updated,shown:before.shown},manual:true,cadLabels:labels}
}
