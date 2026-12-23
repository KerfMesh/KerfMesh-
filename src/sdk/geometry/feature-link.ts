import type { FeatureKind, MeshLink } from '../feature-dimensions'
import { preview, type Pick, type XYZ } from './features'

export const triangleLimit=100_000
type Preview=ReturnType<typeof preview>
export type Recheck={link:MeshLink;kind:FeatureKind}
export type RevisionQuery={revision:Recheck[];positions:Float32Array}
export type RevisionResult={choices:Preview['choices']}|{reason:string}

const key=(x:number,y:number,z:number)=>x+','+y+','+z
// Number vertices by first appearance. Compare the entire ordered weld pattern,
// then the seed triangle and selected boundary, independently of world coordinates.
export function topology(data:Float32Array) {
  if (!data.length || data.length%9 || data.length>9*triangleLimit) return
  const first=new Map<string,number>()
  const stream=new Uint32Array(data.length/3)
  for (let i=0;i<data.length;i+=3) {
    const k=key(data[i],data[i+1],data[i+2])
    const id=first.get(k)??i/3
    stream[i/3]=id
    first.set(k,id)
  }
  return {stream,first}
}
type Topology=NonNullable<ReturnType<typeof topology>>

async function linkFor(t:Topology,seed:number,result:Preview):Promise<MeshLink|undefined> {
  if (!result.choices.length || !result.outline.length || !globalThis.crypto?.subtle) return
  const ids:number[]=[]
  for (const p of result.outline) {
    const id=t.first.get(key(...p))
    if (id===undefined) return
    ids.push(id)
  }
  const outline:string[]=[]
  for(let i=0;i<ids.length;i+=2) outline.push(Math.min(ids[i],ids[i+1])+':'+Math.max(ids[i],ids[i+1]))
  const edge:[number,number]|undefined=result.choices[0].kind==='area'?undefined:[ids[0],ids[1]]
  const boundary=new TextEncoder().encode(JSON.stringify([seed,result.choices[0].kind,outline.sort()]))
  const signature=await topologySignature(t,boundary)
  return {seed,edge,signature}
}

export async function topologySignature(t:Topology,boundary:Uint8Array) {
  const bytes=new Uint8Array(t.stream.byteLength+boundary.length)
  bytes.set(new Uint8Array(t.stream.buffer))
  bytes.set(boundary,t.stream.byteLength)
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
}

export async function linkedPreview(pick:Pick,cut?:Parameters<typeof preview>[1]) {
  const result=preview(pick,cut)
  let link:MeshLink|undefined
  if (!cut && pick.positions && result.choices.length && result.outline.length) {
    const t=topology(pick.positions)
    if (t) link=await linkFor(t,pick.index,result)
  }
  return {...result,link}
}

export async function recheckMesh({positions,revision}:RevisionQuery):Promise<RevisionResult[]> {
  const t=topology(positions)
  const results:RevisionResult[]=[]
  for (const {kind,link} of revision) {
    try {
      const {seed,edge,signature}=link
      const ids=edge??[seed*3,seed*3+1,seed*3+2]
      if (!t || seed*9>=positions.length || ids.some(v=>v>=t.stream.length))
        throw Error('Mesh layout changed or too large.')
      const point=([0,1,2].map(k=>ids.reduce((s,v)=>s+positions[v*3+k],0)/ids.length)) as XYZ
      const result=preview({kind:kind==='area'?'face':kind==='length'?'edge':'circle',index:seed,point,positions})
      const next=await linkFor(t,seed,result)
      if (next?.signature!==signature || !result.choices.some(c=>c.kind===kind))
        throw Error('Mesh connectivity or feature boundary changed.')
      results.push({choices:result.choices})
    } catch(e) {
      results.push({reason:e instanceof Error?e.message:'Feature no longer resolves.'})
    }
  }
  return results
}
