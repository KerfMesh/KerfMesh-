import type { Part } from './contracts'
import WorkerClass from './worker?worker&inline'

/** Parse a local mesh with a cancellable worker. */
export async function read(file: File, scale: number, signal: AbortSignal): Promise<Part[]> {
  if (file.size > 25 * 1024 * 1024) throw Error('Prototype input limit is 25 MiB')
  const format = file.name.split('.').pop()?.toLowerCase()
  if (!['glb', 'stl'].includes(format ?? '')) throw Error('Choose STL or GLB')
  const bytes = await file.arrayBuffer()
  signal.throwIfAborted()
  const worker = new WorkerClass()
  return new Promise<Part[]>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(Error('Cancelled')), { once: true })
    worker.onmessage = ({ data }) => (data.parts ? resolve(data.parts) : reject(Error(data.error)))
    worker.onerror = (e) => reject(Error(e.message || 'Worker unavailable'))
    worker.postMessage({ bytes, format, name: file.name, scale }, [bytes])
  }).finally(() => worker.terminate())
}
