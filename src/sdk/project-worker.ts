import { packProject, projectLimit, unpackProject, type ProjectState } from '../lib/project'

self.onmessage = async ({ data }: MessageEvent<{ file: File; state?: ProjectState }>) => {
  try {
    const { file, state } = data
    if (file.size > (state ? 25 * 1024 * 1024 : projectLimit)) throw Error('File exceeds project limit')
    const bytes = await file.arrayBuffer()
    if (state) self.postMessage({ archive: packProject(state, new Uint8Array(bytes)) })
    else {
      const project = unpackProject(bytes)
      const source = new File([project.source], project.state.sourceName)
      self.postMessage({ source, state: project.state, cad: project.cad })
    }
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : 'Could not read project data' })
  }
}
