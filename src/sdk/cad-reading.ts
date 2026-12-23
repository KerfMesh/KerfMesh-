import { compareSurfaces } from './analytic'
import { cadMeasures } from './feature-dimensions'
import type { Reading, AngleReference, XYZ } from './contracts'
import type { BRepSession, FaceRef } from './kernel'

/** Resolve session-owned faces through the same kernel path for inspection and repair. */
export async function cadFeatureReading(model:BRepSession,ref:FaceRef,anchor:XYZ,signal:AbortSignal):Promise<Reading> {
  const part=model.parts.find(item=>item.id===ref.partId)
  if (!part) throw Error('CAD part is no longer available.')
  const properties=await model.properties(part,ref,signal)
  return {markers:[],cadFaces:[ref],incompleteCad:!!(model.previewWarning || model.omittedParts),
    features:[{anchor,cadFace:ref,surface:properties.surface,area:properties.faceAreaM2}],
    single:{part:ref.partId,kernel:properties.kernel,choices:cadMeasures(anchor,properties)}}
}

export async function cadPairReading(model:BRepSession,a:FaceRef,b:FaceRef,signal:AbortSignal):Promise<Reading> {
  if (a.partId===b.partId && a.faceId===b.faceId) throw Error('Pick two different CAD faces.')
  const answer=await model.minimum(a,b,signal)
  if (answer.status==='unavailable') return {markers:[],unavailable:answer.reason}
  const comparison=answer.surfaces && compareSurfaces(...answer.surfaces)
  const [u,v]=answer.surfaces??[]
  let angleReference:AngleReference|undefined
  if (u && v && u.kind!=='sphere' && v.kind!=='sphere') {
    const mixed=u.kind!==v.kind
    angleReference={kind:mixed?'axis-plane':u.kind==='plane'?'planes':'axes',
      directions:mixed && u.kind==='plane' ? [v.direction,u.direction] : [u.direction,v.direction]}
  }
  const [x,y]=answer.witnesses
  return {markers:[],cadFaces:[a,b],incompleteCad:!!(model.previewWarning || model.omittedParts),comparison,angleReference,
    witnesses:[{part:a.partId,pointM:x},{part:b.partId,pointM:y}],
    provenance:answer.provenance,reference:'Minimum distance',mm:answer.metres*1000,
    features:answer.witnesses.map((anchor,i)=>({anchor,cadFace:i?b:a,surface:answer.surfaces?.[i]})),
    deltaMM:[(y[0]-x[0])*1000,(y[1]-x[1])*1000,(y[2]-x[2])*1000]}
}
