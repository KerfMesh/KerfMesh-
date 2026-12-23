import ProjectWorker from './project-worker?worker&inline'
import type { ProjectState } from '../lib/project'
export { restoreProject, type ProjectState } from '../lib/project'

interface OpenProject { source: File; companions: File[]; cad: boolean; state: ProjectState }

function run(file: File, signal: AbortSignal, state: ProjectState, companions: readonly File[]): Promise<{ archive: Blob }>
function run(file: File, signal: AbortSignal): Promise<OpenProject>
async function run(file: File, signal: AbortSignal, state?: ProjectState, companions: readonly File[] = []) {
  signal.throwIfAborted()
  const worker = new ProjectWorker()
  let cancel: () => void
  return new Promise<OpenProject | { archive: Blob }>((resolve, reject) => {
    cancel = () => reject(signal.reason)
    signal.addEventListener('abort', cancel, { once: true })
    worker.onmessage = ({ data }) => data.error ? reject(Error(data.error)) : resolve(data)
    worker.onerror = worker.onmessageerror = () => reject(Error('Project worker unavailable'))
    worker.postMessage({ file, state, companions })
  }).finally(() => {
    signal.removeEventListener('abort', cancel)
    worker.terminate()
  })
}

export function openProject(file: File, signal: AbortSignal) { return run(file, signal) }
export async function writeProject(file: File, state: ProjectState, signal: AbortSignal, companions: readonly File[] = []) {
  return (await run(file, signal, state, companions)).archive
}
