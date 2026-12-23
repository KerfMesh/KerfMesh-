import type { SavedDimension } from './annotations'
import type { Part, Reading, XYZ } from './contracts'
import type { AnalyticSurface, BRepSession, TessellatedPart } from './kernel'

/** Cross-file hints only. Face IDs and STEP entity numbers are local to one import. */
export interface CadReference {
  path:string[]
  support:AnalyticSurface['kind']
  faces:number
  bounds:number[]
  /** Present together for v7 occurrence-local hints. */
  local?:true
  loops?:number[]
}

const validName=(s:unknown):s is string=>typeof s==='string' && !!s.trim() && s.length<=512 &&
  !/ · #\d+$|^Product \d+$/u.test(s)
const pathOf=(p:Part)=>[...(p.groups??[]).map(g=>g.name),p.name]
const named=(path:string[])=>path.length>0 && path.length<=33 && path.every(validName) && JSON.stringify(path).length<=4096
const fail=():never=>{throw Error('Invalid CAD reference.')}

export function checkedCad(d:SavedDimension):CadReference[]|undefined {
  const refs=d.cad
  if (refs===undefined) return
  if (!Array.isArray(refs) || refs.length!==(d.feature?1:2) || d.provenance.source!=='brep' ||
      d.link || d.pair || d.extended || d.sectioned || d.method!=='minimum' || d.triangle) fail()
  const result=refs.map(r=>{
    if (!r || !Array.isArray(r.path) || !named(r.path) || !['plane','sphere','cylinder'].includes(r.support) ||
        !Number.isSafeInteger(r.faces) || r.faces<1 || r.faces>10000 || !Array.isArray(r.bounds) ||
        r.bounds.length!==6 || !r.bounds.every((v,i)=>Number.isInteger(v) && v>=0 && v<=1000 && (i<3 || v>=r.bounds[i-3]))) fail()
    if (r.local!==undefined || r.loops!==undefined) {
      if (r.local!==true || !Array.isArray(r.loops) || !r.loops.length || r.loops.length>64 ||
          r.loops.some((n,i,a)=>!Number.isInteger(n) || n<1 || n>10000 || (i>0 && n<a[i-1]))) fail()
    }
    return {...(r.local?{local:true as const,loops:[...r.loops!]}:{}),path:[...r.path],support:r.support,faces:r.faces,bounds:[...r.bounds]}
  })
  if (d.feature && d.feature!=='area' && result[0].support==='plane') fail()
  if (d.angular) {
    const [a,b]=result.map(r=>r.support)
    if (a==='sphere' || b==='sphere' ||
        d.angular.kind!==(a!==b?'axis-plane':a==='plane'?'planes':'axes')) fail()
  }
  if (result.length===2) {
    const [a,b]=result
    const same=JSON.stringify(a.path)===JSON.stringify(b.path)
    if (same!==(d.witnesses[0].part===d.witnesses[1].part) ||
        (same && (a.faces!==b.faces || a.bounds.join()===b.bounds.join()))) fail()
  }
  return result
}

type Entry={bounds:number[];seed:number}
const worldIndex=new WeakMap<TessellatedPart,Map<number,Entry>>()
const localIndex=new WeakMap<TessellatedPart,Map<number,Entry>>()

/** Reject reflection, scaling, shear and non-finite coordinates. */
export function validPlacement(frame:TessellatedPart['placement']) {
  const vector=(v:XYZ)=>Array.isArray(v) && v.length===3 && v.every(Number.isFinite)
  if (!frame || !vector(frame.originM) || !Array.isArray(frame.axes) || frame.axes.length!==3 ||
      !frame.axes.every(a=>vector(a) && Math.abs(Math.hypot(...a)-1)<1e-8)) return false
  const [x,y,z]=frame.axes
  return Math.abs(x[0]*y[0]+x[1]*y[1]+x[2]*y[2])<1e-8 &&
    Math.hypot(x[1]*y[2]-x[2]*y[1]-z[0],x[2]*y[0]-x[0]*y[2]-z[1],x[0]*y[1]-x[1]*y[0]-z[2])<1e-8
}

function index(part:TessellatedPart,local:boolean) {
  const frame=local?part.placement:undefined
  if (local && !validPlacement(frame)) return
  const cache=local?localIndex:worldIndex
  const existing=cache.get(part)
  if (existing) return existing
  const {positions,triangleFaces}=part
  if (!triangleFaces || triangleFaces.length>100_000 || triangleFaces.length*9!==positions.length) return
  const map=new Map<number,Entry>()
  const empty=()=>[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
  const box=empty()
  for (let t=0;t<triangleFaces.length;t++) {
    const face=triangleFaces[t]
    let entry=map.get(face)
    if (!entry) map.set(face,entry={bounds:empty(),seed:t})
    const b=entry.bounds
    for (let i=0;i<9;i++) {
      const axis=i%3,k=9*t+i-axis
      const a=frame?.axes[axis],o=frame?.originM
      const x=a && o ? (positions[k]-o[0])*a[0]+(positions[k+1]-o[1])*a[1]+(positions[k+2]-o[2])*a[2] : positions[9*t+i]
      b[axis]=Math.min(b[axis],x)
      b[axis+3]=Math.max(b[axis+3],x)
      box[axis]=Math.min(box[axis],x)
      box[axis+3]=Math.max(box[axis+3],x)
    }
  }
  if (map.size!==part.faceIds.length) return
  // Quantized extents shortlist candidates only. All reported values come from the kernel.
  for (const entry of map.values()) entry.bounds=entry.bounds.map((v,i)=>{
    const axis=i%3,span=box[axis+3]-box[axis]
    return span ? Math.round(1000*(v-box[axis])/span) : 0
  })
  cache.set(part,map)
  return map
}

function occurrences(parts:readonly Part[],path:string[]) {
  const key=JSON.stringify(path)
  return parts.filter(p=>p.id.startsWith('step/') && JSON.stringify(pathOf(p))===key)
}

function candidates(map:Map<number,Entry>,bounds:number[]) {
  return [...map.values()].filter(e=>e.bounds.every((v,i)=>v===bounds[i]))
}

export function captureCad(parts:readonly Part[],reading:Reading,count:1|2):CadReference[]|undefined {
  if (reading.cadFaces?.length!==count || reading.incompleteCad) return
  const result:CadReference[]=[]
  for (const [i,face] of reading.cadFaces.entries()) {
    const part=parts.find(p=>p.id===face.partId) as TessellatedPart|undefined
    const support=reading.features?.[i]?.surface?.kind
    if (!part?.faceIds || !support || face.partId!==(reading.single?.part??reading.witnesses?.[i].part)) return
    const path=pathOf(part)
    if (!named(path) || !part.id.startsWith('step/') || occurrences(parts,path).length!==1) return
    const local=!!part.placement,slot=part.faceIds.indexOf(face.faceId)
    const loops=part.boundaries?.[slot]
    if (local && !loops) return
    const map=index(part,local),entry=map?.get(slot)
    if (!map || !entry || candidates(map,entry.bounds).length!==1) return
    result.push({path,support,faces:map.size,bounds:[...entry.bounds],...(local && loops?{local:true,loops}: {})})
  }
  return result
}

export function resolveCad(model:BRepSession,ref:CadReference) {
  if (model.previewWarning || model.omittedParts) throw Error('Incomplete CAD preview. Check the faces manually.')
  const matches=occurrences(model.parts,ref.path)
  if (matches.length!==1) throw Error(matches.length?'Ambiguous assembly path.':'Assembly path changed.')
  const part=matches[0] as TessellatedPart
  const map=index(part,!!ref.local)
  if (!map || map.size!==ref.faces) throw Error('Face count changed or part exceeds the matching limit.')
  const possible=candidates(map,ref.bounds)
  if (possible.length!==1) throw Error(possible.length?'Ambiguous face bounds.':'Face bounds changed.')
  const {seed}=possible[0]
  if (ref.local && part.boundaries?.[part.triangleFaces[seed]]?.join()!==ref.loops?.join())
    throw Error('Native face boundary changed. Check cutouts and edges.')
  const face=model.face(part.id,seed)
  if (!face) throw Error('CAD face unavailable.')
  const p=part.positions, start=9*seed
  const anchor=[0,1,2].map(i=>(p[start+i]+p[start+i+3]+p[start+i+6])/3) as XYZ
  return {face,anchor}
}
