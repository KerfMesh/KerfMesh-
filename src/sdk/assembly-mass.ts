import type { BRepSession, CadProperties } from './kernel'
import type { BodyStudy } from '../lib/physics'
export { assemblyMass } from '../lib/physics'
export type { Material } from '../lib/materials'

export type Occurrence = CadProperties & { readonly path: string }
export type MassStudy = BodyStudy<Occurrence>
export type MassScope = MassStudy['scope']

/** Bound the worker queue to one native integration at a time. */
export async function readMassStudy(model: BRepSession, scope: MassScope, hidden: ReadonlySet<string>,
  signal: AbortSignal, progress?: (done: number, total: number) => void): Promise<MassStudy> {
  signal.throwIfAborted()
  const { parts, previewWarning, omittedParts } = model
  if (!parts.length) throw Error('Open a STEP model')
  const included = parts.filter(p => scope === 'all' || !hidden.has(p.id))
  const occurrences: Occurrence[] = []
  progress?.(0, included.length)
  for (const part of included) {
    const value = await model.properties(part, undefined, signal)
    const path = [...(part.groups ?? []), part].map(node => node.name).join(' / ')
    occurrences.push({ ...value, path })
    progress?.(occurrences.length, included.length)
  }
  signal.throwIfAborted()
  if (model.parts !== parts) throw Error('The STEP model changed')
  return { scope, previewWarning, omittedParts, occurrences }
}

import { assemblyMass } from '../lib/physics'
import { cell } from './annotations'

/** One row per placed occurrence. Unsupported solids retain explicit missing values. */
export function partsCSV(report:ReturnType<typeof assemblyMass<Occurrence>>) {
  const header='Scope,Part ID,Assembly path,Material,Density kg/m³,Volume m³,Mass kg,Weight N,Center X m,Center Y m,Center Z m,Status,Omitted occurrences,Preview warning'
  const rows=report.parts.map(p=>[report.scope,p.partId,p.path,p.material,p.densityKgM3,p.solid?.volumeM3,
    p.massKg,p.weightN??undefined,...(p.solid?.centerM??[undefined,undefined,undefined]),
    !p.solid?'No verified solid':!p.massKg?'Missing or invalid density':'Calculated',report.omittedParts,report.previewWarning].map(cell).join(','))
  return [header,...rows].join('\r\n')+'\r\n'
}
