import { engine } from './runtime.js'
import { importModel, minimum, properties } from './geometry.js'

self.onmessage = async ({ data }) => {
  const { id, step, a, b } = data
  try {
    if (step) {
      const { oc, memory } = await engine()
      const { parts, previewWarning, omittedParts } = importModel(oc, step)
      self.postMessage({ id, parts, previewWarning, omittedParts, linearBytes: memory.buffer.byteLength },
        parts.flatMap(part => [part.positions.buffer, part.triangleFaces.buffer]))
    } else if (data.partId) {
      self.postMessage({ id, properties: properties(data.partId, data.faceId) })
    } else {
      self.postMessage({ id, result: minimum(a, b) })
    }
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 140) : 'STEP operation failed'
    const memoryFault = /memory access out of bounds|out of memory|memory allocation failed|cannot enlarge memory/i
    if (memoryFault.test(message)) {
      const action = step ? 'open this file' : 'finish the measurement'
      self.postMessage({ id, error: 'CAD memory error. Could not ' + action +
        '. Try a smaller STEP export or a desktop browser.', fatal: true })
    } else self.postMessage({ id, error: message })
  }
}
