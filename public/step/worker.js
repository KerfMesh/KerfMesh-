import { engine } from './runtime.js'
import { importModel, minimum, properties, motionDetails } from './geometry.js'

let heap
function reply(payload,buffers=[]){
  const linearBytes=heap?.buffer.byteLength
  if(!linearBytes||linearBytes>512*1024*1024)throw Error('STEP memory allocation failed')
  self.postMessage({...payload,linearBytes},buffers)
}
self.onmessage = async ({ data }) => {
  const { id, step, a, b } = data
  try {
    if (step) {
      const { oc, memory } = await engine()
      heap=memory
      const { parts, previewWarning, omittedParts } = importModel(oc, step, data.motion === true)
      reply({ id, parts, previewWarning, omittedParts },
        parts.flatMap(part => [part.positions.buffer, part.triangleFaces.buffer]))
    } else if (data.motionDetails) {
      reply({ id, details: motionDetails() })
    } else if (data.partId) {
      reply({ id, properties: properties(data.partId, data.faceId) })
    } else {
      reply({ id, result: minimum(a, b) })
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
