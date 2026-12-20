import { importers } from './importers'
self.onmessage = async ({ data }) => {
  try {
    const parts = await importers[data.format](data.bytes, data.name, data.scale)
    self.postMessage({ parts }, { transfer: parts.map((p) => p.positions.buffer) })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : 'Import failed' })
  }
}
