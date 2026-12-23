import type { FeatureInfo, Snap, XYZ } from './contracts'
import type { CadProperties } from './kernel'

export type FeatureKind = 'length' | 'radius' | 'diameter' | 'area'
export type FeatureMeasure = {
  kind: FeatureKind
  /** Two rendering endpoints in world metres. Area has a single coincident anchor. */
  ends: [XYZ, XYZ]
  value: number // mm or mm² for area
}
export type PairAnchor = MeshLink & {
  snap:Snap
  /** Triangle weights or position along the selected boundary segment. */
  weights?:XYZ
  fraction?:number
}
export type PairLinks = [PairAnchor,PairAnchor]
export type MeshLink = {seed:number;edge?:[number,number];signature:string}
export type SinglePick = { link?:MeshLink; part:string; choices:FeatureMeasure[]; kernel?:string }

function radial(center:XYZ, tip:XYZ, radius:number):FeatureMeasure[] {
  const delta=tip.map((v,i)=>v-center[i])
  const length=Math.hypot(...delta)
  if (!(length>0) || !(radius>0)) return []
  const point=(sign:number)=>center.map((v,i)=>v+sign*delta[i]*radius/length) as XYZ
  return [{kind:'radius',ends:[center,point(1)],value:radius*1000},
    {kind:'diameter',ends:[point(-1),point(1)],value:radius*2000}]
}

function area(anchor:XYZ,m2:number):FeatureMeasure {
  return {kind:'area',ends:[anchor,anchor],value:m2*1e6}
}

export function meshMeasures(kind:Snap,info:FeatureInfo,outline:XYZ[]):FeatureMeasure[] {
  if ((kind==='edge'||kind==='midpoint') && info.length && outline.length>=2)
    return [{kind:'length',ends:[outline[0],outline[1]],value:info.length*1000}]
  if (kind==='face' && info.area) return [area(info.anchor,info.area)]
  if (kind==='circle' && info.radius && outline.length) return radial(info.anchor,outline[0],info.radius)
  return []
}

/** Use the displayed hit only for placement. Values come from the trimmed CAD face and its support. */
export function cadMeasures(point:XYZ,properties:CadProperties):FeatureMeasure[] {
  const s=properties.surface
  const choices:FeatureMeasure[]=[]
  if (s?.kind==='sphere') choices.push(...radial(s.centerM,point,s.radiusM))
  if (s?.kind==='cylinder') {
    const h=s.direction.reduce((n,v,i)=>n+v*(point[i]-s.originM[i]),0)
    const center=s.originM.map((v,i)=>v+s.direction[i]*h) as XYZ
    choices.push(...radial(center,point,s.radiusM))
  }
  if (properties.faceAreaM2) choices.push(area(point,properties.faceAreaM2))
  return choices
}
