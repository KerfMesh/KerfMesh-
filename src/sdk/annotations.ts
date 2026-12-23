import type { DistanceWitness, Metric, Part, Reading } from './contracts'
import { meshProvenance, type MeasurementProvenance } from './kernel'
import { comparison } from './review'
import { fingerprint } from './review-package'

export interface DimensionText {
  title:string
  note:string
  nominalMM?:number
  toleranceMM?:number
}

export interface SavedDimension extends DimensionText {
  witnesses:[DistanceWitness,DistanceWitness]
  distanceMM:number
  method:Metric
  extended:boolean
  provenance:MeasurementProvenance
  shown:boolean
  sectioned:boolean
  offsetMM?:number
  diagonalMM?:number
  angleDegrees?:number
}

export const maxDimensions=100
const limit=1024*1024
const invalid='Invalid saved dimension.'
const nonnegative=(n:unknown):n is number=>typeof n==='number' && Number.isFinite(n) && n>=0
const plain=(s:unknown,n:number):s is string=>typeof s==='string' && s.length<=n

export function dimensionText({title,note,nominalMM,toleranceMM}:DimensionText):DimensionText {
  if (!plain(title,64) || !title.trim() || !plain(note,500)) throw Error('Enter a title up to 64 characters and a note up to 500.')
  if ((nominalMM!==undefined || toleranceMM!==undefined) && (!nonnegative(nominalMM) || !nonnegative(toleranceMM)))
    throw Error('Enter both nominal and ± tolerance in mm, or leave both empty.')
  return {title:title.trim(),note,nominalMM,toleranceMM}
}

export function dimensionStatus(d:SavedDimension) {
  if (d.nominalMM===undefined || d.toleranceMM===undefined) return 'Unchecked'
  return comparison(d.toleranceMM-Math.abs(d.distanceMM-d.nominalMM))
}

function validated(d:SavedDimension,ids:Set<string>):SavedDimension {
  if (!d || !Array.isArray(d.witnesses) || d.witnesses.length!==2 ||
      !['minimum','toA','toB','common'].includes(d.method) || typeof d.extended!=='boolean' ||
      typeof d.sectioned!=='boolean' || typeof d.shown!=='boolean' || !nonnegative(d.distanceMM)) throw Error(invalid)
  function witness(w:DistanceWitness):DistanceWitness {
    if (!w || !ids.has(w.part) || !Array.isArray(w.pointM) || w.pointM.length!==3 || !w.pointM.every(Number.isFinite))
      throw Error('Missing part or invalid dimension point.')
    return {part:w.part,pointM:[...w.pointM]}
  }
  const a=witness(d.witnesses[0]), b=witness(d.witnesses[1])
  const distance=Math.hypot(...a.pointM.map((v,i)=>v-b.pointM[i]))*1000
  if (!Number.isFinite(distance) || Math.abs(distance-d.distanceMM)>Math.max(1e-6,d.distanceMM*1e-12))
    throw Error('Dimension does not match the saved points.')
  const p=d.provenance
  let provenance:MeasurementProvenance
  if (p?.source==='mesh' && p.accuracy==='approximate' && p.toleranceMetres===null) provenance=meshProvenance
  else if (p?.source==='brep' && p.accuracy==='kernel' && plain(p.kernel,120) && p.kernel.trim() && nonnegative(p.toleranceMetres))
    provenance={source:'brep',accuracy:'kernel',kernel:p.kernel,toleranceMetres:p.toleranceMetres}
  else throw Error('Missing or invalid measurement source.')
  const {offsetMM,diagonalMM,angleDegrees}=d
  if ((angleDegrees!==undefined && !Number.isFinite(angleDegrees)) ||
    ((offsetMM!==undefined || diagonalMM!==undefined) && (!nonnegative(offsetMM) || !nonnegative(diagonalMM)))) throw Error(invalid)
  return {...dimensionText(d),witnesses:[a,b],distanceMM:d.distanceMM,method:d.method,extended:d.extended,
    shown:d.shown,sectioned:d.sectioned,provenance,offsetMM,diagonalMM,angleDegrees}
}

export function saveDimension(parts:readonly Part[],reading:Reading,text:DimensionText,sectioned=false):SavedDimension {
  const {witnesses,mm,provenance,triangle}=reading
  if (!witnesses || mm===undefined || !provenance || reading.error || reading.unavailable || reading.calculating)
    throw Error('Finish a distance measurement first.')
  return validated({...text,witnesses,distanceMM:mm,provenance,method:reading.method??'minimum',
    extended:!!reading.extended,shown:true,sectioned,angleDegrees:reading.angle,
    offsetMM:triangle?.offsetMM,diagonalMM:triangle?.diagonalMM},new Set(parts.map(p=>p.id)))
}

function checkRows(parts:readonly Part[],rows:SavedDimension[]) {
  if (!Array.isArray(rows) || !rows.length || rows.length>maxDimensions) throw Error('Choose a file with 1 to 100 dimensions.')
  const ids=new Set(parts.map(p=>p.id))
  return rows.map(row=>validated(row,ids))
}

export async function packDimensions(parts:readonly Part[],items:SavedDimension[],signal:AbortSignal) {
  const dimensions=checkRows(parts,items)
  const data={format:'KerfMesh Dimensions',version:1,geometry:await fingerprint(parts,signal),dimensions}
  if (new Blob([JSON.stringify(data,null,2)]).size>limit) throw Error('Dimensions exceed 1 MiB.')
  return data
}

export async function openDimensions(parts:readonly Part[],file:Blob,signal:AbortSignal) {
  signal.throwIfAborted()
  if (file.size>limit) throw Error('Dimensions exceed 1 MiB.')
  let data
  try { data=JSON.parse(await file.text()) } catch { throw Error('Invalid dimensions file.') }
  signal.throwIfAborted()
  if (data?.format!=='KerfMesh Dimensions' || data.version!==1) throw Error('Choose a KerfMesh dimensions JSON file.')
  const rows=checkRows(parts,data.dimensions)
  if (data.geometry!==await fingerprint(parts,signal)) throw Error('Geometry changed. Open the original model and try again.')
  return rows
}

function cell(v:string|number|undefined) {
  if (v===undefined) return ''
  if (typeof v==='number') return String(v)
  // Quote text and force potential spreadsheet formulas to remain text.
  const prefix=/^[\s\u0000-\u001f]*[=+@-]/u.test(v) ? "'" : ''
  return '"'+prefix+v.replaceAll('"','""')+'"'
}

export function dimensionsCSV(parts:readonly Part[],items:SavedDimension[]) {
  const names=new Map(parts.map(p=>[p.id,p.name]))
  const lines=checkRows(parts,items).map((d,i)=>{
    const [a,b]=d.witnesses
    const p=d.provenance
    return [i+1,d.title,a.part,names.get(a.part),b.part,names.get(b.part),d.method,d.sectioned?'Yes':'No',d.extended?'Yes':'No',
      d.distanceMM,d.nominalMM,d.toleranceMM,d.nominalMM===undefined?undefined:d.distanceMM-d.nominalMM,
      dimensionStatus(d),d.offsetMM,d.diagonalMM,d.angleDegrees,p.source,p.source==='brep'?p.kernel:undefined,
      p.toleranceMetres??undefined,d.note,...a.pointM,...b.pointM].map(cell).join(',')
  })
  return ['No,Title,Part A ID,Part A,Part B ID,Part B,Method,Section active,On extension,Distance mm,Nominal mm,Tolerance +/- mm,Deviation mm,Result,Offset mm,Diagonal mm,Angle deg,Source,Kernel,Kernel tolerance m,Note,Ax m,Ay m,Az m,Bx m,By m,Bz m',...lines].join('\r\n')+'\r\n'
}
