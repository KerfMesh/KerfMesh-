import { engine } from './runtime.js'
import { importModel, minimum } from './geometry.js'

self.onmessage = async ({ data }) => {
  const { id, step, a, b } = data
  try {
    if (step) {
      const { oc, memory } = await engine()
      const part = importModel(oc, step)
      self.postMessage({ id, part, linearBytes: memory.buffer.byteLength },
        [part.positions.buffer, part.triangleFaces.buffer])
    } else {
      self.postMessage({ id, result: minimum(a, b) })
    }
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 140) : 'STEP operation failed'
    self.postMessage({ id, error: message })
  }
}
