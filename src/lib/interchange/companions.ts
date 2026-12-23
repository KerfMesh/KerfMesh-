export interface Companion {
  readonly name: string
  readonly bytes: ArrayBuffer
}

export class MissingCompanions extends Error {
  constructor(readonly names: string[]) {
    super('Missing companion files · ' + names.join(', '))
  }
}

export function checkSelection(source: string, files: readonly string[]) {
  if (!Array.isArray(files) || files.length > 64) throw Error('Select at most 64 companion files')
  if (files.length && !/\.(gltf|obj)$/i.test(source)) throw Error('Select one .gltf or .obj file with its companions')
  const names = new Set([source])
  for (const name of files) {
    if (typeof name !== 'string' || !name || name.length > 255 ||
        /[\\/:\u0000-\u001f]/.test(name) || name === '.' || name === '..')
      throw Error('Invalid companion file name')
    if (names.has(name)) throw Error('Duplicate file name · ' + name)
    names.add(name)
  }
}

/** A flat picker supplies basenames. Two distinct paths cannot alias one selected file. */
export function localPath(uri: string, format:'glTF'|'OBJ') {
  if (/[?#]/.test(uri)) throw Error('Choose local files without queries or fragments')
  let path: string
  try { path = format === 'glTF' ? decodeURIComponent(uri) : uri.replaceAll('\\','/') }
  catch { throw Error('Invalid glTF file URI') }
  const segments = path.split('/').filter(s => s !== '.')
  if (/[\\:\u0000-\u001f]/.test(path) || !segments.length || segments.some(s => !s || s === '..' || s.length > 255))
    throw Error('Only relative local '+format+' paths are supported')
  return { path: segments.join('/'), name: segments.at(-1)! }
}

export function resources(files: readonly Companion[], format:'glTF'|'OBJ' = 'glTF') {
  const available = new Map(files.map(f => [f.name, f.bytes]))
  const required = new Map<string,string>()
  let decoded = 0
  function get(uri: string, image = false) {
    if (typeof uri !== 'string' || !uri) throw Error('Expected a resource path')
    if (format === 'glTF' && /^data:/i.test(uri)) {
      const comma = uri.indexOf(',')
      const mime = uri.slice(5,comma).toLowerCase()
      if (comma < 0 || !(image ? /^image\/(png|jpeg);base64$/ : /^application\/(octet-stream|gltf-buffer);base64$/).test(mime))
        throw Error('Unsupported glTF data URI')
      try {
        const raw = atob(uri.slice(comma+1))
        decoded += raw.length
        if (decoded > 25*1024*1024) throw Error()
        const array = new Uint8Array(raw.length)
        for (let i=0;i<raw.length;i++) array[i] = raw.charCodeAt(i)
        return array.buffer
      } catch { throw Error('Invalid embedded glTF data') }
    }
    const {path,name} = localPath(uri,format)
    if (required.has(name) && required.get(name) !== path) throw Error('Ambiguous '+format+' file name · ' + name)
    required.set(name,path)
    if (required.size > 64) throw Error(format+' requires more than 64 companion files')
    return available.get(name)
  }
  function checkMissing() {
    const missing = [...required.keys()].filter(name => !available.has(name))
    if (missing.length) throw new MissingCompanions(missing)
  }
  function finish() {
    for (const name of available.keys()) if (!required.has(name)) throw Error('Unreferenced file · ' + name)
    checkMissing()
  }
  return {get,finish,checkMissing}
}
