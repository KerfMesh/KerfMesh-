import GeometryWorker from './geometry/worker?worker&inline'
import type { Part } from './contracts'
import type { SavedDimension } from './annotations'
import type { PairAnswer } from './geometry/pair-link'
import type { RevisionResult } from './geometry/feature-link'
import { reviewCad } from './cad-repair'
import type { BRepSession } from './kernel'
import { proposeDimensions } from './dimension-revision'

/** Copy only the current one or two occurrences. Cancel or time out the whole review. */
export async function remeasureDimensions(parts:readonly Part[],rows:SavedDimension[],signal:AbortSignal,model?:BRepSession) {
  signal.throwIfAborted()
  const worker=rows.some(d=>d.link || d.pair)?new GeometryWorker():undefined
  const timeout=new AbortController()
  const request=AbortSignal.any([signal,timeout.signal])
  const timer=setTimeout(()=>timeout.abort(Error('Remeasurement timed out. Try a smaller set.')),30000)
  function send<T>(query:object,buffers:ArrayBuffer[],s:AbortSignal) {
      if (!worker) throw Error('Mesh worker unavailable.')
      let cancel:()=>void
      return new Promise<T>((resolve,reject)=>{
        cancel=()=>reject(s.reason)
        s.addEventListener('abort',cancel,{once:true})
        worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data)
        worker.onerror=worker.onmessageerror=()=>reject(Error('Remeasurement failed. No changes applied.'))
        worker.postMessage(query,buffers)
      }).finally(()=>s.removeEventListener('abort',cancel))
  }
  try {
    const proposals=await proposeDimensions(parts,rows,request,({positions,revision},s)=>{
      const copy=positions.slice()
      return send<RevisionResult[]>({positions:copy,revision},[copy.buffer],s)
    },({pair,method,positions:[a,b]},s)=>{
      const left=a.slice(),right=a===b?left:b.slice()
      return send<PairAnswer>({pair,method,positions:[left,right]},
        left===right?[left.buffer]:[left.buffer,right.buffer],s)
    })
    return model ? await reviewCad(model,proposals,request) : proposals
  } finally {
    clearTimeout(timer)
    worker?.terminate()
  }
}
