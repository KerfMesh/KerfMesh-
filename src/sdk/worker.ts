import { MissingCompanions } from '../lib/interchange/companions'
import { meshFormats } from '../lib/interchange'
import { prepareNavigation } from './navigation-detail'
import { importers } from './importers'
self.onmessage = async ({ data }: MessageEvent<{file:File;scale:number;companions?:File[];progress?:boolean;navigation?:boolean}>) => {
  try {
    const format = meshFormats.resolve(data.file.name)
    if (!format) throw Error('Unsupported mesh format')
    const files = data.companions && await Promise.all(data.companions.map(async f=>({name:f.name,bytes:await f.arrayBuffer()})))
    const parts = await importers[format.extension](await data.file.arrayBuffer(), data.file.name, data.scale, files,
      data.progress ? progress=>self.postMessage({progress},{transfer:[progress.boxes.buffer]}) : undefined)
    if (data.navigation) prepareNavigation(parts)
    const buffers = new Set<Transferable>()
    for (const part of parts) {
      buffers.add(part.positions.buffer)
      if (part.navigation) buffers.add(part.navigation.buffer)
      if (part.uv) buffers.add(part.uv.buffer)
      if (part.surfaceUV) buffers.add(part.surfaceUV.buffer)
      if (part.appearance?.surface?.map) buffers.add(part.appearance.surface.map.image.data.buffer)
      if (part.appearance?.map) buffers.add(part.appearance.map.image.data.buffer)
    }
    transferClips(parts[0]?.animation,buffers)
    self.postMessage({ parts }, { transfer: [...buffers] })
  } catch (e) {
    self.postMessage({ missing: e instanceof MissingCompanions ? e.names : undefined, error: e instanceof Error ? e.message : 'Import failed' })
  }
}

function transferClips(data:import('./clip-data').ClipData|undefined,buffers:Set<Transferable>) {
  if (!data) return
  for (const clip of data.clips) for (const channel of clip.channels) {
    buffers.add(channel.times.buffer)
    buffers.add(channel.values.buffer)
  }
  for (const binding of data.bindings) {
    if (binding.indices) buffers.add(binding.indices.buffer)
    for (const delta of binding.deltas ?? []) buffers.add(delta.buffer)
  }
}
