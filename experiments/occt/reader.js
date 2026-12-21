// One single-threaded kernel per fixture. The host terminates the entire worker on close.
import init from '/reader/replicad_single.js'

import { importModel, minimum } from '/geometry.js'
let oc, memory

async function initialize() {
  const start = performance.now()
  const url = '/reader/replicad_single.wasm'
  const module = await WebAssembly.compileStreaming(fetch(url))
  oc = await init({
    instantiateWasm(imports, ready) {
      const instance = new WebAssembly.Instance(module, imports)
      memory = Object.values(instance.exports).find(value => value instanceof WebAssembly.Memory)
      ready(instance, module)
      return instance.exports
    },
  })
  return performance.now() - start
}

self.onmessage = async ({ data }) => {
  try {
    if (data.step) {
      const initMs = await initialize()
      const { parts, previewWarning } = importModel(oc, data.step)
      self.postMessage({ parts, previewWarning, initMs, linearBytes: memory?.buffer.byteLength },
        parts.flatMap(part => [part.positions.buffer, part.triangleFaces.buffer]))
    } else {
      self.postMessage(minimum(data.a, data.b))
    }
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
