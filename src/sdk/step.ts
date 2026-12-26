import { BRepSession, type BRepKernel, type KernelDistance, type KernelProperties, type TessellatedPart } from './kernel'

type Details = Pick<TessellatedPart,'id'|'surfaces'|'massShape'>
type Reply = { details?: Details[]; id: number; error?: string; fatal?: boolean; previewWarning?: string; omittedParts?: number; parts?: TessellatedPart[]; properties?: KernelProperties; result?: KernelDistance; linearBytes?: number }
type Waiter = { resolve: (value: Reply) => void; reject: (error: Error) => void }

function connect(motion:boolean) {
  const url = new URL('step/worker.js', document.baseURI)
  const worker = new Worker(url, { type: 'module', name: 'KerfMesh STEP' })
  let serial = 0, closed = false
  const active = new Map<number, Waiter>()
  function stop(error = Error('STEP model closed')) {
    if (closed) return
    closed = true
    worker.terminate()
    for (const { reject } of active.values()) reject(error)
    active.clear()
  }
  worker.onerror = worker.onmessageerror = () => stop(Error('Cannot load STEP worker. Reopen the model.'))
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    // A trapped native reader cannot safely answer further geometry queries.
    if (data.fatal) return stop(Error(data.error ?? 'Reopen the STEP model'))
    const waiter = active.get(data.id)
    if (data.error) waiter?.reject(Error(data.error))
    else waiter?.resolve(data)
  }
  async function request(input: object, signal: AbortSignal, buffers: ArrayBuffer[] = []) {
    signal.throwIfAborted()
    if (closed) throw Error('Reopen the STEP model to resume CAD queries')
    const id = ++serial
    const abort = () => active.get(id)?.reject(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    const timer = setTimeout(() => stop(Error('STEP timeout. Reopen the model.')), buffers.length ? (motion ? 180000 : 90000) : ('motionDetails' in input ? 90000 : 15000))
    try {
      return await new Promise<Reply>((resolve, reject) => {
        active.set(id, { resolve, reject })
        worker.postMessage({ id, ...input }, buffers)
      })
    } finally {
      active.delete(id)
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
    }
  }
  return { stop, request }
}

function motionReader(parts: TessellatedPart[], request: ReturnType<typeof connect>['request']) {
  let cache: TessellatedPart[] | undefined
  return async (signal: AbortSignal) => {
    signal.throwIfAborted()
    if (cache) return cache
    const {details} = await request({motionDetails:true}, signal)
    if (!details || details.length !== parts.length) throw Error('Missing motion geometry. Refresh the Viewer.')
    cache = parts.map((part,i) => {
      if (details[i].id !== part.id) throw Error('STEP occurrence changed.')
      return {...part,...details[i]}
    })
    return cache
  }
}

const reader = (motion: boolean): BRepKernel => ({
  name: 'Open CASCADE · replicad-opencascadejs 1.2.1',
  formats: ['step'],
  async open(_format, step, signal) {
    const { stop, request } = connect(motion)
    try {
      const { parts, linearBytes, previewWarning, omittedParts } = await request({ step, motion }, signal, [step])
      if (omittedParts === undefined) throw Error('STEP reader changed. Refresh the page and reopen the model.')
      if (!linearBytes || linearBytes > 512 * 1024 * 1024) throw Error('STEP memory limit exceeded')
      if (!parts?.length || parts.length > 1000) throw Error('No STEP geometry')
      return {
        shapeRevision: 1, motionParts: motionReader(parts,request), parts, previewWarning, omittedParts, dispose: stop,
        async properties(partId, faceId, requestSignal) {
          const response = await request({ partId, faceId }, requestSignal)
          if (!response.properties) throw Error('No STEP properties')
          return response.properties
        },
        async minimum(a, b, requestSignal) {
          const response = await request({ a: a.faceId, b: b.faceId }, requestSignal)
          if (!response.result) throw Error('No STEP measurement')
          return response.result
        },
      }
    } catch (error) {
      stop()
      throw error
    }
  },
})

export async function stepSample(signal: AbortSignal) {
  const response = await fetch(new URL('step/spacing.step', document.baseURI), { signal })
  if (!response.ok) throw Error('STEP sample unavailable')
  return new File([await response.blob()], 'Cylinder spacing.step')
}

/** Load a trusted local STEP file or the bundled two-cylinder example on explicit opt-in. */
export async function openStep(file: File | undefined, signal: AbortSignal, motion = false) {
  if (file && file.size > 25 * 1024 * 1024) throw Error('STEP preview limit is 25 MiB')
  signal.throwIfAborted()
  const source = file ?? await stepSample(signal)
  const bytes = await source.arrayBuffer()
  if (!new TextDecoder().decode(bytes.slice(0, 256)).trimStart().startsWith('ISO-10303-21;'))
    throw Error('Expected a STEP Part 21 file')
  const session = new BRepSession(reader(motion))
  try {
    await session.open('step', bytes, signal)
    return session
  } catch (error) {
    session.dispose()
    throw error
  }
}
