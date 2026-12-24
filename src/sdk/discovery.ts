import type {Definition,Provider} from './studio'

/** A slow or revoked lookup must not replace a newer catalog. */
export class Discovery {
 private latest?:AbortController
 private cache=new Map<Provider,readonly Definition[]>()
 items(p:Provider){return this.cache.get(p)??p.items}
 forget(p?:Provider){
  this.latest?.abort()
  if(p)this.cache.delete(p)
  else this.cache.clear()
 }
 async refresh(sources:Provider[],live:()=>boolean,signal:AbortSignal){
  signal.throwIfAborted()
  this.latest?.abort()
  const request=this.latest=new AbortController()
  const stop=AbortSignal.any([request.signal,signal])
  const pages=await Promise.all(sources.filter(p=>p.discover).map(async p=>{
   const rows=await p.discover!(stop)
   stop.throwIfAborted()
   if(rows.length>256||new Set(rows.map(d=>d.id)).size!==rows.length||rows.some(d=>!d.id||!d.version||!Array.isArray(d.tags)))
    throw Error('Invalid provider response')
   return [p,rows] as const
  }))
  stop.throwIfAborted()
  if(!live())throw Error('Catalog scope changed')
  this.cache=new Map(pages)
 }
}
