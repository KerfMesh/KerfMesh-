/** Structured-cloneable imported animation. All distances are in metres, times in seconds.
 * Node references use source indices. Node records are in parent-before-child order. */
export interface ClipNode {
  index: number
  parent: number // -1 at a scene root
  translation: number[]
  rotation: number[]
  scale: number[]
  matrix?: number[] // local matrix for a static node
  weights?: number[] // rest morph influences
}
export interface ClipChannel {
  node: number
  path: 'translation' | 'rotation' | 'scale' | 'weights'
  interpolation: 'LINEAR' | 'STEP' | 'CUBICSPLINE'
  times: Float32Array
  values: Float32Array
}
export interface SourceClip {
  name: string
  duration: number
  channels: ClipChannel[]
}
export interface ClipBinding {
  id: string // Part.id
  node: number
  rest: number[] // world matrix at rest (column-major, 16 values)
  deltas?: Float32Array[] // world-space POSITION displacements at rest, indexed by source vertex
  indices?: Uint32Array // corner in Part.positions -> source vertex, omitted if identity
}
export interface ClipData {
  nodes: ClipNode[]
  bindings: ClipBinding[]
  clips: SourceClip[]
}
