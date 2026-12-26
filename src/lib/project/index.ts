import {viewData,type ProjectView} from './view'
import { meshFormats } from '../interchange'
import { checkedMotion, type MotionStudy } from '../motion'
import { checkSelection, type Companion } from '../interchange/companions'
import { ArchiveReader, archive, companionPath } from './archive'
import { PhysicalModel, type Vector3SI } from '../physics'
import type { Material } from '../materials'

const sourceLimit = 25 * 1024 * 1024
const metadataLimit = 1024 * 1024
export const projectLimit = sourceLimit + metadataLimit + 8192
export interface ProjectState {
  readonly view?: ProjectView
  /** Embedded dimension exchange packet. Geometry and rows are checked after model import. */
  readonly annotations?: {format:string;version:number;geometry:string;dimensions:readonly unknown[]}
  readonly motion?: MotionStudy
  readonly sourceName: string
  readonly scale: number
  readonly occurrenceIds: readonly string[]
  readonly hidden: readonly string[]
  readonly assignments: readonly (readonly [string, Material])[]
  readonly gravityMps2: Vector3SI
}

function checkIds(ids: readonly string[]) {
  if (!Array.isArray(ids) || ids.length > 1000 || new Set(ids).size !== ids.length ||
      ids.some(id => typeof id !== 'string' || !id || id.length > 2048))
    throw Error('Invalid project occurrence IDs')
}

function validate(state: ProjectState) {
  const { sourceName, scale, occurrenceIds, hidden, assignments, gravityMps2 } = state
  if (typeof sourceName !== 'string' || sourceName.length > 512 || /[\\/\u0000-\u001f]/.test(sourceName) ||
      !(/\.st(ep|p)$/i.test(sourceName) || meshFormats.resolve(sourceName))) throw Error('Invalid embedded model name')
  const ext = sourceName.split('.').pop()!.toLowerCase()
  const cad = ext === 'step' || ext === 'stp'
  if (!(meshFormats.resolve(sourceName)?.units === 'choose' ? [0.001,0.01,0.0254,1] : [1]).includes(scale)) throw Error('Invalid project scale')
  checkIds(occurrenceIds)
  checkIds(hidden)
  const ids = new Set(occurrenceIds)
  if (!ids.size || hidden.some(id => !ids.has(id))) throw Error('Invalid project visibility')
  if (!Array.isArray(assignments) || assignments.length > ids.size || (!cad && assignments.length) ||
      assignments.some(item => !Array.isArray(item) || item.length !== 2) ||
      new Map(assignments).size !== assignments.length || !Array.isArray(gravityMps2))
    throw Error('Invalid physical inputs')
  const physics = new PhysicalModel(ids)
  physics.apply(0, new Map(assignments), gravityMps2)
  const snapshot = physics.snapshot()
  const a=state.annotations
  if (a!==undefined && (!a || a.format!=='KerfMesh Dimensions' || ![1,2,3,4,5,6,7].includes(a.version) ||
      typeof a.geometry!=='string' || !/^[a-f0-9]{64}$/.test(a.geometry) ||
      !Array.isArray(a.dimensions) || !a.dimensions.length || a.dimensions.length>100))
    throw Error('Invalid project dimensions')
  const motion = projectMotion(state.motion,cad,ids)
  return { name: 'source.' + ext, cad, state: { sourceName, scale, occurrenceIds, hidden, ...viewData(state.view,ids,hidden),
    ...(motion && { motion }), ...(a && { annotations:a }),
    assignments: [...snapshot.assignments], gravityMps2: snapshot.gravityMps2 } }
}

function projectMotion(study: MotionStudy|undefined,cad:boolean,ids:Set<string>){
  if (study?.coupling && !cad) throw Error('Assembly motion requires a STEP project')
  return study === undefined ? undefined : checkedMotion(study, ids)
}

function version(motion?: MotionStudy,annotations?:ProjectState['annotations'],view?:ProjectView) {
  if (motion?.strokesM!==undefined) return 7
  if (motion?.coupling) return 6
  if (view!==undefined) return 5
  if (annotations!==undefined) return 4
  return motion?.links !== undefined ? 3 : motion ? 2 : 1
}

export function packProject(inputs: ProjectState, source: Uint8Array<ArrayBuffer>, files: readonly Companion[] = []) {
  const companions = files.map(file=>file.name)
  checkSelection(inputs.sourceName,companions)
  if (files.some(file=>!file.bytes.byteLength) || files.reduce((n,f)=>n+f.bytes.byteLength,source.length)>sourceLimit)
    throw Error('Empty companion or model exceeds 25 MiB')
  if (!source.length || source.length > sourceLimit) throw Error('Embedded model must be 1 byte to 25 MiB')
  const { state, name } = validate(inputs)
  const metadata = new TextEncoder().encode(JSON.stringify({ format: 'KerfMesh', version: version(state.motion,state.annotations,state.view), ...state, ...(files.length && {companions}) }))
  if (metadata.length > metadataLimit) throw Error('Project metadata exceeds 1 MiB')
  return archive(metadata, name, source, files.map(file=>file.bytes))
}

export function unpackProject(buffer: ArrayBuffer) {
  if (buffer.byteLength > projectLimit) throw Error('Project exceeds size limit')
  const zip = new ArchiveReader(new Uint8Array(buffer))
  const metadata = zip.read('project.json', metadataLimit)
  let raw
  try { raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(metadata)) }
  catch { throw Error('Unreadable project metadata') }
  if (raw?.format !== 'KerfMesh' || raw.version !== version(raw.motion,raw.annotations,raw.view)) throw Error('Unsupported KerfMesh project version')
  const { state, name, cad } = validate(raw)
  const source = zip.read(name, sourceLimit)
  const names: string[] = raw.companions === undefined ? [] : raw.companions
  checkSelection(state.sourceName,names)
  let remaining = sourceLimit-source.length
  const companions = names.map((name,i) => {
    const data = zip.read(companionPath(i),remaining)
    remaining -= data.length
    return {name,bytes:data.slice().buffer}
  })
  zip.finish()
  return { state, source, cad, companions }
}

/** Validate the entire placement sequence before changing any active state. */
export function restoreProject(state: ProjectState, parts: readonly { id: string }[], physics?: PhysicalModel) {
  const { occurrenceIds, assignments, gravityMps2 } = state
  if (parts.length !== occurrenceIds.length || parts.some((p,i) => p.id !== occurrenceIds[i]))
    throw Error('Model occurrences changed. Project settings cannot be safely restored.')
  if (assignments.length && !physics) throw Error('Missing physical model')
  physics?.apply(0, new Map(assignments), gravityMps2)
  return new Set(state.hidden)
}
