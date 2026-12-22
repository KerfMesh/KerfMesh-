import GeometryWorker from './geometry/worker?worker&inline'
import { clearanceQuery, type ClearanceReport, type PartPair } from './geometry/clearance'
import type { MotionStudy } from '../lib/motion'
import type { Part } from './contracts'

/** Transfer only copies of the chosen meshes. The same parts remain live in the viewer. */
export async function checkClearance(parts: readonly Part[], study: MotionStudy,
  pairs: readonly PartPair[], signal: AbortSignal): Promise<ClearanceReport[]> {
  signal.throwIfAborted()
  const request = clearanceQuery(parts, study, pairs)
  const surfaces = request.surfaces.map(({id, positions}) => ({id, positions:positions.slice()}))
  const worker = new GeometryWorker()
  let timer: ReturnType<typeof setTimeout>
  let cancel: () => void
  return new Promise<ClearanceReport[]>((resolve,reject) => {
    cancel = () => reject(signal.reason)
    signal.addEventListener('abort', cancel, { once:true })
    timer = setTimeout(() => reject(Error('Check timed out. Try one smaller pair.')), 30000)
    worker.onerror = worker.onmessageerror = () => reject(Error('Clearance worker failed.'))
    worker.onmessage = ({data}) => data.error ? reject(Error(data.error)) : resolve(data)
    worker.postMessage({ ...request, surfaces }, surfaces.map(s => s.positions.buffer))
  }).finally(() => {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
    worker.terminate()
  })
}
