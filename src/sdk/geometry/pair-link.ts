import { Box3, Line3, Triangle, Vector3 } from 'three'
import type { Metric, XYZ } from '../contracts'
import type { PairAnchor, PairLinks } from '../feature-dimensions'
import { evaluate, type Pick, type Request, type Result } from './features'
import { topology, topologySignature } from './feature-link'
import { dimensionTriangle } from './dimension'

export type PairQuery={pair:PairLinks;method:Metric;positions:[Float32Array,Float32Array]}
type Topology=NonNullable<ReturnType<typeof topology>>
const vertex=(data:Float32Array,id:number)=>new Vector3().fromArray(data,3*id)
function triangle(data:Float32Array,seed:number) {
  const i=seed*3
  return new Triangle(vertex(data,i),vertex(data,i+1),vertex(data,i+2))
}

async function identify(p:Pick,outline:XYZ[],t:Topology):Promise<PairAnchor|undefined> {
  const snap=p.kind,seed=p.index,data=p.positions!
  const segment=snap==='edge'||snap==='midpoint'||snap==='circle'
  if ((segment||snap==='face') && !outline.length) return
  const ids:number[]=[]
  for(const v of outline) {
    const id=t.first.get(v.join(','))
    if (id===undefined) return
    ids.push(id)
  }
  const edge:[number,number]|undefined=segment?[ids[0],ids[1]]:undefined
  const boundary=new TextEncoder().encode(JSON.stringify([snap,seed,ids]))
  const signature=await topologySignature(t,boundary)
  const result:PairAnchor={snap,seed,signature,edge}
  const point=new Vector3(...p.point)
  if (snap==='edge' && edge) {
    result.fraction=new Line3(vertex(data,edge[0]),vertex(data,edge[1])).closestPointToPointParameter(point,true)
    if (!Number.isFinite(result.fraction)) return
  } else if (!segment && seed>=0) {
    const weights=triangle(data,seed).getBarycoord(point,new Vector3())?.toArray()
    if (!weights || !weights.every(n=>n>=-1e-6 && n<=1+1e-6)) return
    result.weights=weights
  }
  return result
}

/** Compute a live reading once. Capture both references or leave the reading a snapshot. */
export async function linkedPair(request:Request):Promise<Result> {
  const {a,b,cut}=request
  let left:XYZ[]=[],right:XYZ[]=[]
  const result=evaluate(request,(x,y)=>{left=x;right=y})
  if (cut || !a.positions || !b.positions || !globalThis.crypto?.subtle || 'error' in result) return result
  const first=topology(a.positions)
  const second=a.positions===b.positions?first:topology(b.positions)
  if (!first || !second) return result
  const x=await identify(a,left,first),y=await identify(b,right,second)
  if (x && y) result.pairLinks=[x,y]
  return result
}

/** Locate a segment by its interior, even if the recorded anchor was a shared corner. */
function restore(link:PairAnchor,positions:Float32Array):Pick {
  const {snap:kind,seed:index,edge,weights,fraction}=link
  const mismatch='Mesh layout changed.'
  if (index*9>=positions.length || edge?.some(id=>id*3>=positions.length)) throw Error(mismatch)
  if (index===-1) return {kind,index,positions,point:new Box3().setFromArray(positions).getCenter(new Vector3()).toArray()}
  const face=triangle(positions,index)
  if (!face.getArea()) throw Error('A reference triangle collapsed.')
  if (edge) {
    const line=new Line3(vertex(positions,edge[0]),vertex(positions,edge[1]))
    if (!line.distanceSq()) throw Error('A reference edge collapsed.')
    return {kind,index,positions,point:line.at(fraction??.5,new Vector3()).toArray(),
      locate:line.getCenter(new Vector3()).toArray()}
  }
  if (!weights) throw Error(mismatch)
  const point=new Vector3().addScaledVector(face.a,weights[0]).addScaledVector(face.b,weights[1]).addScaledVector(face.c,weights[2])
  return {kind,index,positions,point:point.toArray(),normal:face.getNormal(new Vector3()).toArray(),
    triangle:[face.a.toArray(),face.b.toArray(),face.c.toArray()]}
}

export async function recheckPair({pair,method,positions}:PairQuery) {
  try {
    const result=await linkedPair({a:restore(pair[0],positions[0]),b:restore(pair[1],positions[1])})
    if ('error' in result) throw Error(result.error)
    if (!result.pairLinks || pair.some((link,i)=>link.signature!==result.pairLinks![i].signature))
      throw Error('Mesh connectivity or selected boundary changed.')
    const projection=method==='minimum'?undefined:result.analysis[method]
    const ends=method==='minimum'?result.ends:projection?.ends
    if (!ends) throw Error(projection?.explanation??'Original projection is unavailable.')
    const triangle=method==='minimum'?undefined:dimensionTriangle(result.analysis,method)
    return {ends,extended:projection?.extended,angle:result.angle,angleReference:result.angleReference,triangle}
  } catch(e) {
    return {reason:e instanceof Error?e.message:'Pair no longer resolves.'}
  }
}
export type PairAnswer=Awaited<ReturnType<typeof recheckPair>>
