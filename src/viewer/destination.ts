import { projectExtension } from '../sdk/engineering'

type Picker = (options: {
  suggestedName: string
  types: { description: string; accept: Record<string, string[]> }[]
}) => Promise<FileSystemFileHandle>

export function locationPicker() {
  const picker = (window as Window & { showSaveFilePicker?: Picker }).showSaveFilePicker
  return typeof picker === 'function' ? picker.bind(window) : undefined
}

export async function writeToLocation(file: File, choose: Picker) {
  const handle = await choose({ suggestedName: file.name,
    types: [{ description: 'KerfMesh project', accept: { 'application/octet-stream': [projectExtension] } }] })
  if (!handle.name.toLowerCase().endsWith(projectExtension))
    throw Error('Choose a filename ending in ' + projectExtension)
  const output = await handle.createWritable()
  try {
    await output.write(file)
    await output.close()
  } catch (e) {
    await output.abort().catch(() => {})
    throw e
  }
}

export function download(file: File) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
