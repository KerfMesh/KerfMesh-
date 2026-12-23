import GeometryWorker from './geometry/worker?worker&inline'
import { surfaceQuery, clearanceQuery, type SurfaceQuery, type ClearanceReport, type PartPair } from './geometry/clearance'
import { rangePoses, type MotionRange, type RangeReport } from './geometry/motion-range'
import type { MotionStudy } from '../lib/motion'
import type { Part } from './contracts'

export async function checkClearance(parts: readonly Part[], study: MotionStudy,
  pairs: readonly PartPair[], signal: AbortSignal): Promise<ClearanceReport[]> {
  signal.throwIfAborted()
  return check<ClearanceReport[]>(clearanceQuery(parts,study,pairs),signal)
}

/** Closest surfaces in the imported pose, independent of motion and view cuts. */
export async function checkStaticGap(parts:readonly Part[],pair:PartPair,signal:AbortSignal) {
  signal.throwIfAborted()
  const [result]=await check<ClearanceReport[]>(surfaceQuery(parts,[pair]),signal)
  return result
}

export async function checkMotionRange(parts: readonly Part[], study: MotionStudy,
  pairs: readonly PartPair[], range: MotionRange, signal: AbortSignal, progress?: (done:number) => void) {
  signal.throwIfAborted()
  const request=clearanceQuery(parts,study,pairs)
  rangePoses(request,range)
  return check<RangeReport>(request,signal,range,progress)
}

/** One worker and one copy of each selected surface for the entire check. */
async function check<T>(request:SurfaceQuery,
  signal: AbortSignal, range?: MotionRange, progress?: (done:number) => void): Promise<T> {
  signal.throwIfAborted()
  const surfaces = request.surfaces.map(({id, positions}) => ({id, positions:positions.slice()}))
  const worker = new GeometryWorker()
  let timer: ReturnType<typeof setTimeout>
  let cancel: () => void
  return new Promise<T>((resolve,reject) => {
    cancel = () => reject(signal.reason)
    signal.addEventListener('abort', cancel, { once:true })
    timer = setTimeout(() => reject(Error('Check timed out. Try fewer samples or a smaller pair.')), 30000)
    worker.onerror = worker.onmessageerror = () => reject(Error('Clearance worker failed.'))
    worker.onmessage = ({data}) => {
      if (data.error) reject(Error(data.error))
      else if (data.completed !== undefined) progress?.(data.completed)
      else resolve(data)
    }
    worker.postMessage({ ...request, surfaces, range }, surfaces.map(s => s.positions.buffer))
  }).finally(() => {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
    worker.terminate()
  })
}
