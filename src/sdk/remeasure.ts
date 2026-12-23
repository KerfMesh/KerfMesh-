import GeometryWorker from './geometry/worker?worker&inline'
import type { Part } from './contracts'
import type { SavedDimension } from './annotations'
import type { RevisionResult } from './geometry/feature-link'
import { proposeDimensions } from './dimension-revision'

/** Only the active occurrence is copied to the worker. Cancel or time out the whole review. */
export async function remeasureDimensions(parts:readonly Part[],rows:SavedDimension[],signal:AbortSignal) {
  signal.throwIfAborted()
  const worker=new GeometryWorker()
  const timeout=new AbortController()
  const request=AbortSignal.any([signal,timeout.signal])
  const timer=setTimeout(()=>timeout.abort(Error('Remeasurement timed out. Try a smaller set.')),30000)
  try {
    return await proposeDimensions(parts,rows,request,async ({positions,revision},s)=>{
      let cancel:()=>void
      return new Promise<RevisionResult[]>((resolve,reject)=>{
        cancel=()=>reject(s.reason)
        s.addEventListener('abort',cancel,{once:true})
        worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data)
        worker.onerror=worker.onmessageerror=()=>reject(Error('Remeasurement failed. No changes applied.'))
        const copy=positions.slice()
        worker.postMessage({positions:copy,revision},[copy.buffer])
      }).finally(()=>s.removeEventListener('abort',cancel))
    })
  } finally {
    clearTimeout(timer)
    worker.terminate()
  }
}
