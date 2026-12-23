import { MissingCompanions } from '../lib/interchange/companions'
import { meshFormats } from '../lib/interchange'
import { importers } from './importers'
self.onmessage = async ({ data }: MessageEvent<{file:File;scale:number;companions:File[]}>) => {
  try {
    const format = meshFormats.resolve(data.file.name)
    if (!format) throw Error('Unsupported mesh format')
    const files = await Promise.all(data.companions.map(async f=>({name:f.name,bytes:await f.arrayBuffer()})))
    const parts = await importers[format.extension](await data.file.arrayBuffer(), data.file.name, data.scale, files)
    self.postMessage({ parts }, { transfer: parts.map((p) => p.positions.buffer) })
  } catch (e) {
    self.postMessage({ missing: e instanceof MissingCompanions ? e.names : undefined, error: e instanceof Error ? e.message : 'Import failed' })
  }
}
