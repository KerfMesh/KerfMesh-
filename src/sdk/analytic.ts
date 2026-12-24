import type { XYZ } from './contracts'

/** World-space supporting geometry. Direction is a unit axis or plane normal.
 * Origin is any point on that reference, never an inferred face centroid. */
export type AnalyticSurface =
  | { readonly kind: 'plane'; readonly originM: XYZ; readonly direction: XYZ }
  | { readonly kind: 'cylinder'; readonly originM: XYZ; readonly direction: XYZ; readonly radiusM: number }
  | { readonly kind: 'sphere'; readonly centerM: XYZ; readonly radiusM: number }

export interface ReferenceComparison {
  readonly reference: 'axes' | 'planes' | 'axis-plane' | 'centers' | 'center-axis' | 'center-plane'
  /** Smaller, unsigned angle. Axis and plane directions have no preferred sign. */
  readonly angleRad?: number
  /** Distance on unbounded references, distinct from a trimmed-face minimum. */
  readonly spacingM?: number
}

const point = (p: XYZ) => Array.isArray(p) && p.length === 3 && [p[0],p[1],p[2]].every(Number.isFinite)
const length = (v: XYZ) => Math.hypot(...v)
const delta = (a: XYZ, b: XYZ): XYZ => [b[0]-a[0], b[1]-a[1], b[2]-a[2]]
const dot = (a: XYZ, b: XYZ) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
const cross = (a: XYZ, b: XYZ): XYZ =>
  [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]

export function validateSurface(s: AnalyticSurface | null) {
  if (s === null) return
  if (s && (s.kind === 'plane' || (s.radiusM > 0 && Number.isFinite(s.radiusM)))) {
    if (s.kind === 'sphere' && point(s.centerM)) return
    if ((s.kind === 'plane' || s.kind === 'cylinder') && point(s.originM) && point(s.direction)
        && Math.abs(length(s.direction) - 1) <= 1e-12) return
  }
  throw Error('Invalid analytic surface')
}

function compare(a: AnalyticSurface, b: AnalyticSurface): ReferenceComparison {
  if (a.kind === 'sphere') {
    if (b.kind === 'sphere') return { reference: 'centers', spacingM: length(delta(a.centerM, b.centerM)) }
    const d = delta(a.centerM, b.originM)
    return b.kind === 'plane'
      ? { reference: 'center-plane', spacingM: Math.abs(dot(d, b.direction)) }
      : { reference: 'center-axis', spacingM: length(cross(d, b.direction)) }
  }
  if (b.kind === 'sphere') return compare(b, a)
  const d = delta(a.originM, b.originM)
  const normal = cross(a.direction, b.direction)
  const sine = length(normal), cosine = Math.abs(dot(a.direction, b.direction))
  // Only expose a constant offset to a plane when parallel to numerical precision.
  const parallel = 32 * Number.EPSILON
  if (a.kind !== b.kind) {
    const plane = a.kind === 'plane' ? a : b
    return { reference: 'axis-plane', angleRad: Math.atan2(cosine, sine),
      spacingM: cosine <= parallel ? Math.abs(dot(d, plane.direction)) : undefined }
  }
  const angleRad = Math.atan2(sine, cosine)
  if (a.kind === 'plane') return { reference: 'planes', angleRad,
    spacingM: sine <= parallel ? Math.abs(dot(d, a.direction)) : undefined }
  // Near-parallel skew axes have an ill-conditioned common normal.
  const spacingM = sine <= parallel ? length(cross(d, a.direction))
    : sine > 1e-8 ? Math.abs(dot(d, normal)) / sine : undefined
  return { reference: 'axes', angleRad, spacingM }
}

export function compareSurfaces(a: AnalyticSurface | null, b: AnalyticSurface | null) {
  validateSurface(a)
  validateSurface(b)
  if (!a || !b) return
  const result = compare(a, b)
  if (result.spacingM !== undefined && !Number.isFinite(result.spacingM)) throw Error('Invalid reference spacing')
  return result
}

/** Directed angle of the two projections into the plane normal to axis. */
export function directedAngle(a:XYZ,b:XYZ,axis:XYZ){
 if(!point(a)||!point(b)||!point(axis)||Math.abs(length(axis)-1)>1e-12)throw Error('Invalid angle frame')
 const u=cross(axis,a),v=cross(axis,b)
 if(Math.min(length(u),length(v))<=1e-12)throw Error('Degenerate projection')
 const angle=Math.atan2(dot(axis,cross(u,v)),dot(u,v))
 if(!Number.isFinite(angle))throw Error('Invalid angle')
 return angle
}
export function projectSegment(p:XYZ,a:XYZ,b:XYZ,uncertaintyM:number|null=null){
 if(!point(p)||!point(a)||!point(b)||uncertaintyM!==null&&(!Number.isFinite(uncertaintyM)||uncertaintyM<0))
  throw Error('Invalid measurement')
 const ab=delta(a,b),den=dot(ab,ab)
 if(den<=1e-24)throw Error('Degenerate segment')
 const parameter=dot(delta(a,p),ab)/den,t=Math.max(0,Math.min(1,parameter))
 const witnessM=a.map((v,i)=>v+t*ab[i]) as XYZ,distanceM=length(delta(p,witnessM))
 if(![distanceM,parameter].every(Number.isFinite))throw Error('Invalid projection')
 return {witnessM,distanceM,parameter,clamped:t!==parameter,
  intervalM:uncertaintyM===null?null:[Math.max(0,distanceM-uncertaintyM),distanceM+uncertaintyM]}
}
export type RevolvedReference={originM:XYZ;direction:XYZ}&(
 {kind:'cone';heightM:number;baseRadiusM:number}|{kind:'torus';majorRadiusM:number;minorRadiusM:number})
/** Unsigned distance to the lateral surface of a finite cone (origin at tip)
 * or a complete ring torus. No end cap, trims or inference from STEP meshes. */
export function revolvedDistance(p:XYZ,s:RevolvedReference){
 validateSurface({kind:'plane',originM:s.originM,direction:s.direction})
 if(!point(p))throw Error('Invalid point')
 const d=delta(s.originM,p),z=dot(d,s.direction),r=length(cross(d,s.direction))
 if(!Number.isFinite(r+Math.abs(z)))throw Error('Invalid reference')
 if(s.kind==='cone'&&s.heightM>0&&s.baseRadiusM>0)
  return projectSegment([r,z,0],[0,0,0],[s.baseRadiusM,s.heightM,0]).distanceM
 if(s.kind==='torus'&&s.majorRadiusM>s.minorRadiusM&&s.minorRadiusM>0&&Number.isFinite(s.majorRadiusM))
  return Math.abs(Math.hypot(r-s.majorRadiusM,z)-s.minorRadiusM)
 throw Error('Unsupported revolved reference')
}

/** Point to a finite circular arc in its supplied orthonormal frame. */
export function arcWitness(p:XYZ,centre:XYZ,x:XYZ,y:XYZ,radiusM:number,sweepRad:number){
 if(![p,centre,x,y].every(point)||Math.abs(length(x)-1)>1e-10||Math.abs(length(y)-1)>1e-10||
    Math.abs(dot(x,y))>1e-10)throw Error('Invalid arc frame')
 if(!Number.isFinite(radiusM)||radiusM<=0||!Number.isFinite(sweepRad)||sweepRad<=0||sweepRad>2*Math.PI)
  throw Error('Invalid arc extent')
 const v=delta(centre,p)
 const theta=(Math.atan2(dot(v,y),dot(v,x))+2*Math.PI)%(2*Math.PI)
 const at=(a:number)=>centre.map((c,i)=>c+radiusM*(x[i]*Math.cos(a)+y[i]*Math.sin(a))) as XYZ
 const candidates=theta<=sweepRad?[theta]:[0,sweepRad]
 const results=candidates.map(angleRad=>{
  const witnessM=at(angleRad)
  return {witnessM,angleRad,distanceM:length(delta(witnessM,p))}
 })
 const best=results.sort((a,b)=>a.distanceM-b.distanceM)[0]
 if(!Number.isFinite(best.distanceM))throw Error('Arc range exceeded')
 return best
}
