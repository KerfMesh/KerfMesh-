import type {Definition,Provider} from './studio'

const maxPages=4,limit=256
async function read(p:Provider,signal:AbortSignal,live:()=>boolean){
 const result:Definition[]=[],ids=new Set<string>()
 for(let page=0;page<maxPages;page++){
  signal.throwIfAborted()
  requireLive(live)
  const {items,more}=p.discoverPage?await p.discoverPage(page,signal):{items:await p.discover!(signal),more:false}
  signal.throwIfAborted()
  if(!Array.isArray(items)||items.length>limit||typeof more!=='boolean'||more&&!items.length)
   throw Error('Invalid provider page')
  for(const d of items){
   check(d,ids)
   result.push(d)
  }
  if(!more)return result
 }
 throw Error('Too many provider pages')
}
function check(d:Definition,ids:Set<string>){
 if(!d?.id||ids.has(d.id)||!d.version||!Array.isArray(d.tags))throw Error('Invalid provider response')
 ids.add(d.id)
}

/** Publish a complete snapshot only after all pages and providers succeed. */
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
  const pages=await Promise.all(sources.filter(p=>p.discoverPage||p.discover).map(async p=>
   [p,await read(p,stop,live)] as const))
  stop.throwIfAborted()
  requireLive(live)
  this.cache=new Map(pages)
 }
}
function requireLive(live:()=>boolean){if(!live())throw Error('Catalog scope changed')}
