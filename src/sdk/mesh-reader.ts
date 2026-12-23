import { MissingCompanions, checkSelection } from '../lib/interchange/companions'
import { meshFormats } from '../lib/interchange'
import type { Part } from './contracts'
import WorkerClass from './worker?worker&inline'

/** Parse a local mesh with a cancellable worker. */
export async function read(file: File, scale: number, signal: AbortSignal, companions?: readonly File[]): Promise<Part[]> {
  signal.throwIfAborted()
  if (!Number.isFinite(scale) || scale <= 0) throw Error('Invalid model scale')
  checkSelection(file.name,companions?.map(f=>f.name) ?? [])
  if ((companions ?? []).reduce((n,f)=>n+f.size,file.size) > 25 * 1024 * 1024) throw Error('Combined file limit is 25 MiB')
  if (!meshFormats.resolve(file.name)) throw Error('Choose STL, OBJ, glTF or GLB')
  const worker = new WorkerClass()
  let cancel: () => void
  return new Promise<Part[]>((resolve, reject) => {
    cancel = () => reject(Error('Cancelled'))
    signal.addEventListener('abort', cancel, { once: true })
    worker.onmessage = ({ data }) => (data.parts ? resolve(data.parts) : reject(data.missing ? new MissingCompanions(data.missing) : Error(data.error)))
    worker.onerror = (e) => reject(Error(e.message || 'Worker unavailable'))
    worker.postMessage({ file, scale, companions })
    worker.onmessageerror = () => reject(Error('Unreadable worker response'))
  }).finally(() => {
    signal.removeEventListener('abort', cancel)
    worker.terminate()
  })
}
