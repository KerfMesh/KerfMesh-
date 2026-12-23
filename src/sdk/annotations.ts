import { captureCad, checkedCad, type CadReference } from './cad-reference'
import type { FeatureKind, MeshLink, PairAnchor } from './feature-dimensions'
import type { DistanceWitness, Metric, Part, Reading, AngleReference, DimensionTriangle, XYZ } from './contracts'
import { meshProvenance, type MeasurementProvenance } from './kernel'
import { comparison } from './review'
import { fingerprint } from './review-package'

export interface DimensionText {
  title:string
  note:string
  nominalMM?:number
  toleranceMM?:number
  nominalMM2?:number
  toleranceMM2?:number
  nominalDeg?:number
  toleranceDeg?:number
}

type SavedAnchor=PairAnchor & {occurrence:string}

export interface SavedDimension extends DimensionText {
  witnesses:[DistanceWitness,DistanceWitness]
  distanceMM:number
  method:Metric
  extended:boolean
  feature?:FeatureKind
  cad?:CadReference[]
  link?:MeshLink & {occurrence:string}
  pair?:[SavedAnchor,SavedAnchor]
  areaMM2?:number
  // A CAD property has no reported distance solver tolerance.
  provenance:MeasurementProvenance | {source:'brep';accuracy:'kernel';kernel:string;toleranceMetres:null}
  shown:boolean
  sectioned:boolean
  offsetMM?:number
  diagonalMM?:number
  angleDegrees?:number
  /** Present only for an independent angle annotation. */
  angular?:AngleReference
  triangle?:Pick<DimensionTriangle,'base'|'foot'|'facet'>
}

export const maxDimensions=100
const limit=1024*1024
const invalid='Invalid saved dimension.'
const nonnegative=(n:unknown):n is number=>typeof n==='number' && Number.isFinite(n) && n>=0
const plain=(s:unknown,n:number):s is string=>typeof s==='string' && s.length<=n

export function dimensionText({title,note,nominalMM,toleranceMM,nominalDeg,toleranceDeg,nominalMM2,toleranceMM2}:DimensionText):DimensionText {
  if (!plain(title,64) || !title.trim() || !plain(note,500)) throw Error('Enter a title up to 64 characters and a note up to 500.')
  if ((nominalMM!==undefined || toleranceMM!==undefined) && (!nonnegative(nominalMM) || !nonnegative(toleranceMM)))
    throw Error('Enter both nominal and ± tolerance in mm, or leave both empty.')
  if ((nominalDeg!==undefined || toleranceDeg!==undefined) &&
      (!nonnegative(nominalDeg) || nominalDeg>90 || !nonnegative(toleranceDeg)))
    throw Error('Enter a nominal angle from 0 to 90° and a non-negative tolerance, or leave both empty.')
  if ((nominalMM2!==undefined || toleranceMM2!==undefined) &&
      (!nonnegative(nominalMM2) || !nonnegative(toleranceMM2)))
    throw Error('Enter both nominal and ± tolerance in mm², or leave both empty.')
  return {title:title.trim(),note,nominalMM,toleranceMM,nominalDeg,toleranceDeg,nominalMM2,toleranceMM2}
}

export function dimensionStatus(d:SavedDimension) {
  if (d.feature==='area') return d.nominalMM2===undefined || d.toleranceMM2===undefined ? 'Unchecked'
    : comparison(d.toleranceMM2-Math.abs(d.areaMM2!-d.nominalMM2))
  if (d.angular) return d.nominalDeg===undefined || d.toleranceDeg===undefined ? 'Unchecked'
    : comparison(d.toleranceDeg-Math.abs(d.angleDegrees!-d.nominalDeg))
  if (d.nominalMM===undefined || d.toleranceMM===undefined) return 'Unchecked'
  return comparison(d.toleranceMM-Math.abs(d.distanceMM-d.nominalMM))
}

function vector(v:unknown):v is XYZ {
  return Array.isArray(v) && v.length===3 && v.every(Number.isFinite)
}
const lengthMM=(a:XYZ,b:XYZ)=>Math.hypot(...a.map((n,i)=>n-b[i]))*1000
const close=(a:number,b:number)=>Math.abs(a-b)<=Math.max(1e-6,b*1e-12)

function triangleData(d:SavedDimension) {
  const t=d.triangle
  if (t===undefined) return
  if (!t || !vector(t.base) || (t.foot!==0 && t.foot!==1) || typeof t.facet!=='boolean'
    || d.method==='minimum' || (d.method==='toA' && t.foot!==0) || (d.method==='toB' && t.foot!==1)
    || !nonnegative(d.offsetMM) || !nonnegative(d.diagonalMM)
    || !close(lengthMM(t.base,d.witnesses[t.foot].pointM),d.offsetMM)
    || !close(lengthMM(t.base,d.witnesses[1-t.foot].pointM),d.diagonalMM)
    || !close(Math.hypot(d.offsetMM,d.distanceMM),d.diagonalMM)) throw Error('Invalid perpendicular triangle.')
  const base:XYZ=[...t.base]
  return {foot:t.foot,facet:t.facet,base}
}

function angleData(d:SavedDimension):AngleReference|undefined {
  const ref=d.angular
  if (ref===undefined) {
    if (d.nominalDeg!==undefined || d.toleranceDeg!==undefined) throw Error(invalid)
    return
  }
  if (!ref || !['lines','planes','line-plane','axes','axis-plane'].includes(ref.kind)
    || !Array.isArray(ref.directions) || ref.directions.length!==2
    || !ref.directions.every(v=>vector(v) && Math.abs(Math.hypot(...v)-1)<1e-9)
    || d.triangle!==undefined || d.offsetMM!==undefined || d.nominalMM!==undefined || d.toleranceMM!==undefined
    || !nonnegative(d.angleDegrees) || d.angleDegrees>90) throw Error('Invalid angle annotation.')
  const [a,b]=ref.directions
  const dot=Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])
  const radians=d.angleDegrees*Math.PI/180
  const expected=ref.kind.endsWith('-plane')?Math.sin(radians):Math.cos(radians)
  if (Math.abs(expected-dot)>1e-9) throw Error('Angle does not match its references.')
  return {kind:ref.kind,directions:[[...a],[...b]]}
}

export function occurrence(part:Part) {
  return JSON.stringify([part.id,part.name,part.groups?.map(g=>[g.id,g.name])??[]])
}

function checkedLink(d:SavedDimension) {
  const l=d.link
  if (l===undefined) return
  const index=(n:number)=>Number.isInteger(n) && n>=0 && n<300_000
  if (!l || !d.feature || d.sectioned || d.provenance.source!=='mesh' ||
      !index(l.seed) || l.seed>=100_000 || !plain(l.signature,64) || !/^[a-f0-9]{64}$/.test(l.signature) ||
      !plain(l.occurrence,4096) || !l.occurrence.length ||
      (d.feature==='area'? l.edge!==undefined : !Array.isArray(l.edge) || l.edge.length!==2 ||
        !l.edge.every(index) || l.edge[0]===l.edge[1])) throw Error('Invalid feature reference.')
  const edge:[number,number]|undefined=l.edge && [l.edge[0],l.edge[1]]
  return {seed:l.seed,edge,signature:l.signature,occurrence:l.occurrence}
}

function checkedPair(d:SavedDimension):SavedDimension['pair'] {
  const pair=d.pair
  if (pair===undefined) return
  const error='Invalid pair reference.'
  if (!Array.isArray(pair) || pair.length!==2 || d.link!==undefined || d.feature!==undefined ||
    d.sectioned || d.provenance.source!=='mesh') throw Error(error)
  function anchor(l:SavedAnchor):SavedAnchor {
    if (!l || !['surface','vertex','edge','midpoint','circle','face','part'].includes(l.snap) ||
        !Number.isInteger(l.seed) || l.seed<(l.snap==='part'?-1:0) || l.seed>=100000 ||
        !plain(l.signature,64) || !/^[a-f0-9]{64}$/.test(l.signature) ||
        !plain(l.occurrence,4096) || !l.occurrence.length) throw Error(error)
    const {snap,seed,edge,weights,fraction,signature,occurrence}=l
    const segment=snap==='edge'||snap==='midpoint'||snap==='circle'
    if (segment ? !Array.isArray(edge) || edge.length!==2 || edge[0]===edge[1] ||
      !edge.every(v=>Number.isInteger(v)&&v>=0&&v<300000) : edge!==undefined) throw Error(error)
    if (snap==='edge' ? !nonnegative(fraction) || fraction>1 : fraction!==undefined) throw Error(error)
    if (!segment && seed>=0 ? !vector(weights) || weights.some(v=>v< -1e-6 || v>1+1e-6) ||
      Math.abs(weights[0]+weights[1]+weights[2]-1)>1e-8 : weights!==undefined) throw Error(error)
    return {snap,seed,edge:edge&&[...edge],weights:weights&&[...weights],fraction,signature,occurrence}
  }
  const a=anchor(pair[0]),b=anchor(pair[1])
  const line=(v:SavedAnchor)=>v.snap==='edge'||v.snap==='midpoint'
  const directional=(v:SavedAnchor)=>line(v)||v.snap==='face'||v.snap==='circle'
  if (d.method==='common' && !(line(a)&&line(b))) throw Error(error)
  if (d.angular && (!directional(a)||!directional(b)||
      d.angular.kind!==(line(a)!==line(b)?'line-plane':line(a)?'lines':'planes'))) throw Error(error)
  return [a,b]
}

function validated(d:SavedDimension,ids?:Set<string>):SavedDimension {
  if (!d || !Array.isArray(d.witnesses) || d.witnesses.length!==2 ||
      !['minimum','toA','toB','common'].includes(d.method) || typeof d.extended!=='boolean' ||
      typeof d.sectioned!=='boolean' || typeof d.shown!=='boolean' || !nonnegative(d.distanceMM)) throw Error(invalid)
  function witness(w:DistanceWitness):DistanceWitness {
    if (!w || typeof w.part!=='string' || !w.part || (ids && !ids.has(w.part)) || !vector(w.pointM))
      throw Error('Missing part or invalid dimension point.')
    return {part:w.part,pointM:[...w.pointM]}
  }
  const a=witness(d.witnesses[0]), b=witness(d.witnesses[1])
  const distance=lengthMM(a.pointM,b.pointM)
  if (!close(distance,d.distanceMM))
    throw Error('Dimension does not match the saved points.')
  const p=d.provenance
  const {feature,areaMM2}=d
  if (feature!==undefined && (!['length','radius','diameter','area'].includes(feature) ||
      a.part!==b.part || d.method!=='minimum' || d.extended || d.angular!==undefined ||
      d.angleDegrees!==undefined || d.triangle!==undefined || d.offsetMM!==undefined ||
      (feature!=='area' && !(distance>0 && d.distanceMM>0)))) throw Error(invalid)
  if (feature==='area') {
    if (!nonnegative(areaMM2) || !areaMM2 || distance!==0 || d.distanceMM!==0 ||
        d.nominalMM!==undefined || d.toleranceMM!==undefined) throw Error('Invalid face area.')
  } else if (areaMM2!==undefined || d.nominalMM2!==undefined || d.toleranceMM2!==undefined) throw Error(invalid)
  let provenance:SavedDimension['provenance']
  if (p?.source==='mesh' && p.accuracy==='approximate' && p.toleranceMetres===null) provenance=meshProvenance
  else if (p?.source==='brep' && p.accuracy==='kernel' && plain(p.kernel,120) && p.kernel.trim() &&
      (feature ? p.toleranceMetres===null && feature!=='length' : nonnegative(p.toleranceMetres)))
    provenance={source:'brep',accuracy:'kernel',kernel:p.kernel,toleranceMetres:p.toleranceMetres}
  else throw Error('Missing or invalid measurement source.')
  const {offsetMM,diagonalMM,angleDegrees}=d
  if ((angleDegrees!==undefined && !Number.isFinite(angleDegrees)) ||
    ((offsetMM!==undefined || diagonalMM!==undefined) && (!nonnegative(offsetMM) || !nonnegative(diagonalMM)))) throw Error(invalid)
  return {...dimensionText(d),feature,areaMM2,cad:checkedCad(d),link:checkedLink(d),pair:checkedPair(d),witnesses:[a,b],distanceMM:d.distanceMM,method:d.method,extended:d.extended,
    shown:d.shown,sectioned:d.sectioned,provenance,offsetMM,diagonalMM,angleDegrees,triangle:triangleData(d),angular:angleData(d)}
}

export function saveDimension(parts:readonly Part[],reading:Reading,text:DimensionText,sectioned=false,kind:'distance'|'angle'='distance'):SavedDimension {
  const {witnesses,mm,provenance,triangle}=reading
  if (!witnesses || mm===undefined || !provenance || reading.error || reading.unavailable || reading.calculating)
    throw Error('Finish a distance measurement first.')
  const angular=kind==='angle' ? reading.angleReference : undefined
  if (kind==='angle' && !angular) throw Error('Choose two directional features to save an angle.')
  const legs=angular ? undefined : triangle
  const angle=reading.comparison?.angleRad
  let pair:SavedDimension['pair']
  if (!sectioned && provenance.source==='mesh' && reading.pairLinks) {
    const identities=witnesses.map(w=>parts.find(p=>p.id===w.part)).map(p=>p && occurrence(p))
    const [a,b]=identities
    if (a && b && a.length<=4096 && b.length<=4096)
      pair=[{...reading.pairLinks[0],occurrence:a},{...reading.pairLinks[1],occurrence:b}]
  }
  const cad=!sectioned && provenance.source==='brep' ? captureCad(parts,reading,2) : undefined
  return validated({...text,cad,pair,witnesses,distanceMM:mm,provenance,method:reading.method??'minimum',
    extended:!!reading.extended,shown:true,sectioned,angular,triangle:legs,
    angleDegrees:angle===undefined?reading.angle:angle*180/Math.PI,
    offsetMM:legs?.offsetMM,diagonalMM:legs?.diagonalMM},new Set(parts.map(p=>p.id)))
}

export function saveFeature(parts:readonly Part[],reading:Reading,kind:FeatureKind,text:DimensionText,sectioned=false):SavedDimension {
  const single=reading.single
  const measure=single?.choices.find(c=>c.kind===kind)
  if (!single || !measure || reading.witnesses || reading.error || reading.unavailable || reading.calculating)
    throw Error('Pick one supported feature first.')
  const {part,kernel}=single
  const [a,b]=measure.ends
  const source=parts.find(p=>p.id===part)
  const identity=source && single.link && !sectioned && !kernel ? occurrence(source) : undefined
  const link=identity && identity.length<=4096 && single.link ? {...single.link,occurrence:identity} : undefined
  const area=kind==='area'
  const cad=!sectioned && kernel ? captureCad(parts,reading,1) : undefined
  return validated({...text,cad,feature:kind,link,method:'minimum',extended:false,shown:true,sectioned,
    distanceMM:area?0:measure.value,areaMM2:area?measure.value:undefined,
    witnesses:[{part,pointM:a},{part,pointM:b}],
    provenance:kernel ? {source:'brep',accuracy:'kernel',kernel,toleranceMetres:null} : meshProvenance
  },new Set(parts.map(p=>p.id)))
}

function checkRows(parts:readonly Part[]|undefined,rows:SavedDimension[]) {
  if (!Array.isArray(rows) || !rows.length || rows.length>maxDimensions) throw Error('Choose a file with 1 to 100 dimensions.')
  const ids=parts && new Set(parts.map(p=>p.id))
  return rows.map(row=>validated(row,ids))
}

export async function packDimensions(parts:readonly Part[],items:SavedDimension[],signal:AbortSignal) {
  return dimensionPacket(parts,items,await fingerprint(parts,signal))
}

/** Bind one validated writer to this immutable document, hashing geometry only once. */
export async function dimensionWriter(parts:readonly Part[],signal:AbortSignal) {
  const geometry=await fingerprint(parts,signal)
  return {geometry,encode:(items:SavedDimension[])=>dimensionPacket(parts,items,geometry)}
}

function dimensionPacket(parts:readonly Part[],items:SavedDimension[],geometry:string) {
  const dimensions=checkRows(parts,items)
  const data={format:'KerfMesh Dimensions',version:dimensions.some(d=>d.cad?.some(r=>r.local))?7:dimensions.some(d=>d.cad)?6:dimensions.some(d=>d.pair)?5:dimensions.some(d=>d.link)?4:dimensions.some(d=>d.feature)?3:2,geometry,dimensions}
  if (new Blob([JSON.stringify(data,null,2)]).size>limit) throw Error('Dimensions exceed 1 MiB.')
  return data
}

export async function inspectDimensions(parts:readonly Part[],file:Blob,signal:AbortSignal) {
  signal.throwIfAborted()
  if (file.size>limit) throw Error('Dimensions exceed 1 MiB.')
  let data
  try { data=JSON.parse(await file.text()) } catch { throw Error('Invalid dimensions file.') }
  signal.throwIfAborted()
  if (data?.format!=='KerfMesh Dimensions' || ![1,2,3,4,5,6,7].includes(data.version) || !plain(data.geometry,64) || !/^[a-f0-9]{64}$/.test(data.geometry)) throw Error('Choose a KerfMesh dimensions JSON file.')
  const changed=data.geometry!==await fingerprint(parts,signal)
  const rows=checkRows(changed?undefined:parts,data.dimensions)
  if ((data.version===7)!==rows.some(d=>d.cad?.some(r=>r.local))) throw Error('Invalid KerfMesh local reference version.')
  if (data.version===6 && !rows.some(d=>d.cad)) throw Error('Missing KerfMesh CAD references.')
  if (data.version<6 && rows.some(d=>d.cad)) throw Error('Invalid CAD reference version.')
  if (data.version<5 && rows.some(d=>d.pair)) throw Error('Invalid pair reference version.')
  if (data.version<4 && rows.some(d=>d.link)) throw Error('Invalid feature reference version.')
  if (data.version<3 && rows.some(d=>d.feature)) throw Error('Invalid KerfMesh dimensions version.')
  if (data.version===1 && rows.some(d=>d.angular || d.triangle)) throw Error('Invalid legacy dimensions file.')
  return {changed,rows}
}

export async function openDimensions(parts:readonly Part[],file:Blob,signal:AbortSignal) {
  const {changed,rows}=await inspectDimensions(parts,file,signal)
  if (changed) throw Error('Geometry changed. Open the original model and try again.')
  return rows
}

export function cell(v:string|number|undefined) {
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
    const single=!!d.feature
    return [i+1,d.title,a.part,names.get(a.part),single?undefined:b.part,single?undefined:names.get(b.part),d.feature??d.method,d.sectioned?'Yes':'No',d.extended?'Yes':'No',
      d.angular||d.feature==='area'?undefined:d.distanceMM,d.nominalMM,d.toleranceMM,d.nominalMM===undefined?undefined:d.distanceMM-d.nominalMM,
      dimensionStatus(d),d.offsetMM,d.diagonalMM,d.angleDegrees,p.source,p.source==='brep'?p.kernel:undefined,
      p.toleranceMetres??undefined,d.note,...a.pointM,...(d.feature==='area'?[undefined,undefined,undefined]:b.pointM),d.feature??(d.angular?'Angle':'Distance'),d.angular?.kind,
      d.nominalDeg,d.toleranceDeg,d.nominalDeg===undefined?undefined:d.angleDegrees!-d.nominalDeg,
      d.triangle ? (d.triangle.foot?'B':'A') : undefined,...(d.triangle?.base??[undefined,undefined,undefined]),
      d.areaMM2,d.nominalMM2,d.toleranceMM2,d.nominalMM2===undefined?undefined:d.areaMM2!-d.nominalMM2].map(cell).join(',')
  })
  return ['No,Title,Part A ID,Part A,Part B ID,Part B,Method,Section active,On extension,Distance mm,Nominal mm,Tolerance +/- mm,Deviation mm,Result,Offset mm,Diagonal mm,Angle deg,Source,Kernel,Kernel tolerance m,Note,Ax m,Ay m,Az m,Bx m,By m,Bz m,Annotation,Angle reference,Nominal deg,Tolerance +/- deg,Deviation deg,Foot,Base X m,Base Y m,Base Z m,Area mm²,Nominal mm²,Tolerance +/- mm²,Deviation mm²',...lines].join('\r\n')+'\r\n'
}
