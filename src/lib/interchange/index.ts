/** Descriptor lookup is safe to use without importing a renderer or a worker. */
export interface MeshFormat {
  readonly extension: string
  readonly label: string
  readonly units: 'metres' | 'choose'
}

export function createMeshRegistry<T extends MeshFormat>(definitions: readonly T[]) {
  const index = new Map<string, Readonly<T>>()
  for (const definition of definitions) {
    const {extension,label,units} = definition
    if (!/^[a-z0-9]{1,16}$/.test(extension) || !label.trim() || !['metres','choose'].includes(units))
      throw Error('Invalid mesh format')
    if (index.has(extension)) throw Error('Duplicate mesh extension: ' + extension)
    index.set(extension,Object.freeze({...definition}))
  }
  return Object.freeze({
    formats: Object.freeze([...index.values()]),
    resolve(filename: string) {
      const suffix = /\.([a-z0-9]{1,16})$/i.exec(filename)
      return suffix ? index.get(suffix[1].toLowerCase()) : undefined
    },
  })
}

export const meshFormats = createMeshRegistry([
  {extension:'stl',label:'STL',units:'choose'},
  {extension:'obj',label:'OBJ',units:'choose'},
  {extension:'gltf',label:'glTF',units:'metres'},
  {extension:'glb',label:'GLB',units:'metres'},
] as const)
export type MeshExtension = typeof meshFormats.formats[number]['extension']
