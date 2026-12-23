import { meshFormats } from '../lib/interchange'
import { importers } from './importers'
self.onmessage = async ({ data }) => {
  try {
    const format = meshFormats.resolve(data.name)
    if (!format) throw Error('Unsupported mesh format')
    const parts = await importers[format.extension](data.bytes, data.name, data.scale)
    self.postMessage({ parts }, { transfer: parts.map((p) => p.positions.buffer) })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : 'Import failed' })
  }
}
