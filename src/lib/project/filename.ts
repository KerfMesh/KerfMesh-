export const projectExtension = '.km'

export function projectBase(name: string) {
  return name.trim().replace(/(?:\.(?:km|kerfmesh))+$/i, '').trim()
}

/** Routing hint only. The worker validates every archive before importing it. */
export async function isProject(file: File) {
  if (/\.(km|kerfmesh)$/i.test(file.name)) return true
  // Some download managers replace the suffix or append .zip or .bin.
  // The first stored ZIP member in v1 always starts with this local header.
  const marker = 'project.json'
  const header = new Uint8Array(await file.slice(0, 30 + marker.length).arrayBuffer())
  return header.length === 30 + marker.length &&
    new DataView(header.buffer).getUint32(0, true) === 0x04034b50 &&
    header[26] === marker.length && header[27] === 0 &&
    new TextDecoder().decode(header.subarray(30)) === marker
}
