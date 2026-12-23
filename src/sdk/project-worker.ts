import { packProject, projectLimit, unpackProject, type ProjectState } from '../lib/project'

self.onmessage = async ({ data }: MessageEvent<{ file: File; state?: ProjectState; companions: File[] }>) => {
  try {
    const { file, state, companions } = data
    if (companions.length > 64 || companions.reduce((n,f)=>n+f.size,file.size) > (state ? 25 * 1024 * 1024 : projectLimit)) throw Error('File exceeds project limit')
    const bytes = await file.arrayBuffer()
    if (state) {
      const files = await Promise.all(companions.map(async f=>({name:f.name,bytes:await f.arrayBuffer()})))
      self.postMessage({ archive: packProject(state, new Uint8Array(bytes),files) })
    }
    else {
      const project = unpackProject(bytes)
      const source = new File([project.source], project.state.sourceName)
      const files = project.companions.map(f=>new File([f.bytes],f.name))
      self.postMessage({ source, companions:files, state: project.state, cad: project.cad })
    }
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : 'Could not read project data' })
  }
}
