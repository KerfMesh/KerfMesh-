import type { Part, Section, XYZ } from './contracts'
import type { PartPair } from './geometry/clearance'
import { reviewInputs, type ReviewLimits, type ReviewResult } from './review'

export interface ReviewCamera {
  eyeM:XYZ
  targetM:XYZ
  halfSpanM:number
  zoom:number
}
export interface ReviewView {
  camera:ReviewCamera
  cut:Required<Section>|null
  hidden:string[]
}
export interface ReviewAnchor {
  pair:PartPair
  limits:ReviewLimits
}
export interface ReviewDraft extends ReviewView,ReviewAnchor {
  comment:string
  revision:string
}

const limit=1024*1024
const invalid='Invalid KerfMesh review package.'
const stale='Stale review. Open the matching model and check the source revision.'
const encoder=new TextEncoder()

// Match the decoded assembly, including hidden geometry and placement.
// Chunk Web Crypto work so that the extra geometry copy stays bounded.
export async function fingerprint(parts:readonly Part[],signal:AbortSignal) {
  signal.throwIfAborted()
  if (!globalThis.crypto?.subtle) throw Error('Review packages require HTTPS or localhost.')
  const metadata=parts.map(p=>[p.id,p.name,p.groups?.map(g=>[g.id,g.name])??[],p.positions.length])
  const hashes:number[]=[]
  async function digest(bytes:Uint8Array<ArrayBuffer>) {
    const hash=await crypto.subtle.digest('SHA-256',bytes)
    signal.throwIfAborted()
    hashes.push(...new Uint8Array(hash))
  }
  await digest(encoder.encode(JSON.stringify(metadata)))
  const block=new Uint8Array(limit)
  let used=0
  for (const {positions} of parts) {
    const bytes=new Uint8Array(positions.buffer,positions.byteOffset,positions.byteLength)
    for (let offset=0;offset<bytes.length;) {
      const n=Math.min(block.length-used,bytes.length-offset)
      block.set(bytes.subarray(offset,offset+n),used)
      used+=n
      offset+=n
      if (used===block.length) {
        await digest(block)
        used=0
      }
    }
  }
  if (used) await digest(block.subarray(0,used))
  const hash=await crypto.subtle.digest('SHA-256',new Uint8Array(hashes))
  signal.throwIfAborted()
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}

function vector(value:unknown):value is XYZ {
  return Array.isArray(value) && value.length===3 && value.every(n=>Number.isFinite(n) && Math.abs(n)<=1e12)
}

export function validateCamera(camera:ReviewCamera) {
  if (!camera || !vector(camera.eyeM) || !vector(camera.targetM)
    || !Number.isFinite(camera.halfSpanM) || camera.halfSpanM<1e-10 || camera.halfSpanM>1e12
    || !Number.isFinite(camera.zoom) || camera.zoom<1e-8 || camera.zoom>1e8
    || Math.hypot(...camera.eyeM.map((v,i)=>v-camera.targetM[i]))<1e-9)
    throw Error('Invalid review camera.')
}

function validated(parts:readonly Part[],draft:ReviewDraft):ReviewDraft {
  const {camera,hidden,cut,comment,revision,pair,limits}=draft
  if (typeof revision!=='string' || !revision.trim() || revision.length>80)
    throw Error('Enter the current source revision for review handoff.')
  if (typeof comment!=='string' || !comment.trim() || comment.length>2000)
    throw Error('Add a review comment of up to 2,000 characters.')
  validateCamera(camera)
  if (cut!==null && (!cut || !['x','y','z'].includes(cut.axis) || typeof cut.flipped!=='boolean'
    || !Number.isFinite(cut.fraction) || cut.fraction<0 || cut.fraction>1
    || !['open','solid','hatch','cross'].includes(cut.fill))) throw Error('Invalid review section.')
  const ids=new Set(parts.map(p=>p.id))
  if (!Array.isArray(hidden) || new Set(hidden).size!==hidden.length || hidden.some(id=>!ids.has(id))
    || !Array.isArray(pair) || pair.length!==2 || pair[0]===pair[1]
    || pair.some(id=>!ids.has(id) || hidden.includes(id))) throw Error(stale)
  if (!limits) throw Error(invalid)
  const {axis,nominalMM,toleranceMM,minimumMM}=limits
  const {eyeM,targetM,halfSpanM,zoom}=camera
  return {revision:revision.trim(),comment:comment.trim(),pair:[pair[0],pair[1]],hidden:[...hidden],
    limits:reviewInputs({axis,nominalMM,toleranceMM,minimumMM}),
    camera:{eyeM:[...eyeM],targetM:[...targetM],halfSpanM,zoom},
    cut:cut && {axis:cut.axis,fraction:cut.fraction,flipped:cut.flipped,fill:cut.fill}}
}

export async function packReview(parts:readonly Part[],draft:ReviewDraft,result:ReviewResult,signal:AbortSignal) {
  const view=validated(parts,draft)
  const {extentMM}=result.dimension
  const {gapMM,status}=result.clearance
  const record={format:'KerfMesh Review',version:1,...view,extentMM,gapMM,status,
    geometry:await fingerprint(parts,signal)}
  if (encoder.encode(JSON.stringify(record,null,2)).length>limit) throw Error('Review exceeds 1 MiB.')
  return record
}

/** Verify the entire sidecar before the host changes visibility or camera.
 * Always compute fresh witnesses, comparisons and provenance on the recipient's mesh. */
export async function openReview(parts:readonly Part[],revision:string,file:Blob,signal:AbortSignal,
  measure:(anchor:ReviewAnchor,signal:AbortSignal)=>Promise<ReviewResult>) {
  signal.throwIfAborted()
  if (!revision.trim()) throw Error('Enter the current source revision before opening a review.')
  if (file.size>limit) throw Error('Review exceeds 1 MiB.')
  let raw
  try { raw=JSON.parse(await file.text()) }
  catch { throw Error(invalid) }
  signal.throwIfAborted()
  if (raw?.format!=='KerfMesh Review' || raw.version!==1
    || ![raw.extentMM,raw.gapMM].every(n=>Number.isFinite(n) && n>=0)
    || typeof raw.geometry!=='string' || !/^[a-f0-9]{64}$/.test(raw.geometry)) throw Error(invalid)
  const draft=validated(parts,raw)
  if (revision.trim()!==draft.revision || raw.geometry!==await fingerprint(parts,signal)) throw Error(stale)
  const result=await measure({pair:draft.pair,limits:draft.limits},signal)
  signal.throwIfAborted()
  if (Math.abs(result.dimension.extentMM-raw.extentMM)>1e-6 ||
    Math.abs(result.clearance.gapMM-raw.gapMM)>1e-6 || result.clearance.status!==raw.status)
    throw Error('Stale review. The anchored measurements have changed.')
  return {draft,result,packet:{...draft,geometry:raw.geometry,extentMM:raw.extentMM,gapMM:raw.gapMM,status:raw.status}}
}
