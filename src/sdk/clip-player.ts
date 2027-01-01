import { Box3, Matrix4, Quaternion, Vector3 } from 'three'
import type { ClipBinding, ClipChannel, ClipNode, ClipData } from './clip-data'
import type { Part } from './document'

/** The display surface borrows these objects until the next sample. */
export interface ClipPose {
  part: Part
  matrix: readonly number[]
  deformed: boolean
  /** Only generated surfaces with changing material coordinates set this. */
  uvChanged?: boolean
}

function interval(times: Float32Array, seconds: number) {
  let lo = 0, hi = times.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (times[mid] <= seconds) lo = mid + 1
    else hi = mid
  }
  return lo
}

function interpolate(out: number[], values: Float32Array, a:number, b:number, t:number, span:number, cubic:boolean) {
  const n = out.length
  if (cubic) {
    // glTF tangents are derivatives per second, stored before/after each value.
    const v = t*t*(3-2*t), u = span*t*(1-t)
    for (let i=0;i<n;i++) out[i] = (1-v)*values[a+i] + v*values[b+i]
      + u*((1-t)*values[a+n+i] - t*values[b-n+i])
  } else {
    for (let i=0;i<n;i++) out[i] = values[a+i]*(1-t) + values[b+i]*t
  }
}

function channelSample(channel: ClipChannel, seconds: number, out: number[], qa:Quaternion, qb:Quaternion) {
  const { times, values, interpolation, path } = channel
  const lo = interval(times, seconds)
  const left = Math.max(0, lo - 1)
  const right = Math.min(lo, times.length - 1)
  const cubic = interpolation === 'CUBICSPLINE'
  const n = out.length, stride = cubic ? n * 3 : n
  const a = left * stride + (cubic ? n : 0), b = right * stride + (cubic ? n : 0)
  const span = times[right] - times[left]
  const t = span && interpolation !== 'STEP' ? (seconds - times[left]) / span : 0
  if (path === 'rotation' && interpolation === 'LINEAR') {
    qa.fromArray(values,a).slerp(qb.fromArray(values,b),t).toArray(out)
  } else interpolate(out,values,a,b,t,span,cubic)
}

function nodeState(source: ClipNode) {
  const translation = [...source.translation], rotation = [...source.rotation], scale = [...source.scale]
  const weights = [...(source.weights ?? [])]
  const world = new Matrix4(), position = new Vector3(), q = new Quaternion(), size = new Vector3()
  return {
    source, translation, rotation, scale, weights, world,
    reset() {
      for (const key of ['translation', 'rotation', 'scale', 'weights'] as const) {
        const original = source[key]
        if (original) for (let i=0;i<original.length;i++) this[key][i] = original[i]
      }
    },
    update(parent?: Matrix4) {
      if (source.matrix) world.fromArray(source.matrix)
      else {
        q.fromArray(rotation)
        if (!(q.lengthSq() > 1e-18)) throw Error('Invalid interpolated quaternion')
        world.compose(position.fromArray(translation), q.normalize(), size.fromArray(scale))
      }
      if (parent) world.premultiply(parent)
      if (!world.elements.every(Number.isFinite)) throw Error('Non-finite animation transform')
    },
  }
}

function morph(binding: ClipBinding, weights: number[], rest: number[] | undefined,
    base: Float32Array, output: Float32Array) {
  const { deltas, indices } = binding
  if (!deltas) return
  output.set(base)
  for (let i=0;i<deltas.length;i++) {
    const factor = weights[i] - (rest?.[i] ?? 0)
    if (factor === 0) continue
    const delta = deltas[i]
    for (let j=0,k=0;j<base.length;j+=3,k++) {
      const p = indices ? indices[k]*3 : j
      output[j] += factor*delta[p]
      output[j+1] += factor*delta[p+1]
      output[j+2] += factor*delta[p+2]
    }
  }
  if (!output.every(Number.isFinite)) throw Error('Non-finite animation shape')
}

/** A disposable presentation of an imported clip. Never write into inspection buffers.
 * Local transforms are accumulated in source hierarchy order, then made relative
 * to the rest world geometry which KerfMesh uses for inspection and measurements. */
export function createClipPlayer(parts: readonly Part[], data: ClipData) {
  const qa = new Quaternion(), qb = new Quaternion()
  const states = data.nodes.map(nodeState)
  const nodes = new Map(states.map(s => [s.source.index,s]))
  const bindings = new Map(data.bindings.map(b => [b.id,b]))
  const entries = parts.map(original => {
    const binding = bindings.get(original.id)
    if (!binding) throw Error('Missing animation part')
    const node = nodes.get(binding.node)!
    const inverse = new Matrix4().fromArray(binding.rest).invert()
    const transform = new Matrix4()
    const deformed = !!binding.deltas
    const positions = deformed ? original.positions.slice() : original.positions
    const part = {...original, positions, repeat:undefined, navigation:undefined,
      normals:deformed ? undefined : original.normals, animation:undefined}
    const pose: ClipPose = { part, matrix:transform.elements, deformed }
    return { pose, update() {
      transform.multiplyMatrices(node.world,inverse)
      for (const value of transform.elements) {
        if (!Number.isFinite(Math.fround(value))) throw Error('Animation outside display range')
      }
      morph(binding,node.weights,node.source.weights,original.positions,positions)
    }}
  })
  const frame = entries.map(e => e.pose)
  let active = -1
  return {
    parts: frame.map(p=>p.part),
    sample(index: number, seconds: number): readonly ClipPose[] {
      const clip = data.clips[index]
      if (!clip || !Number.isFinite(seconds)) throw Error('Unknown animation or invalid time')
      if (index !== active) {
        for (const state of states) state.reset()
        active = index
      }
      const time = Math.max(0, Math.min(clip.duration, seconds))
      for (const channel of clip.channels) channelSample(channel, time, nodes.get(channel.node)![channel.path], qa, qb)
      for (const state of states) state.update(nodes.get(state.source.parent)?.world)
      for (const entry of entries) entry.update()
      return frame
    },
  }
}


/** Frame a cluster of flexible elements without relying on part names.
 * Use centres to avoid dragging the focus to a distant end of one long cable. */
export function clipView(frame: readonly ClipPose[], hidden: ReadonlySet<string>, detail:boolean, aspect:number) {
  const box = new Box3(), target = new Vector3(), size = new Vector3()
  const total = new Box3(), world = new Matrix4()
  let count = 0
  for (const pose of frame) {
    if ((detail && !pose.deformed) || hidden.has(pose.part.id)) continue
    box.setFromArray(pose.part.positions).applyMatrix4(world.fromArray(pose.matrix))
    if (box.isEmpty()) continue
    total.union(box)
    target.add(box.getCenter(size))
    count++
  }
  if (!count) return
  if (detail) target.divideScalar(count)
  else total.getCenter(target)
  total.getSize(size)
  const radius = Math.max(1e-6, size.x, size.y, size.z)
  const eye = new Vector3(0.23,0.19,1).normalize().multiplyScalar(6*radius).add(target)
  // The orthographic renderer expresses its span on the shorter screen dimension.
  const rotation=world.identity().lookAt(eye,target,new Vector3(0,1,0)).transpose()
  total.translate(target.clone().negate()).applyMatrix4(rotation).getSize(size)
  const projected=Math.max(size.x / Math.max(1,aspect),size.y * Math.min(1,aspect))
  const halfSpanM=Math.max(1e-6,projected*0.62,detail ? radius*0.39 : 0)
  return {eyeM:eye.toArray(),targetM:target.toArray(),halfSpanM,zoom:1}
}
