import { Matrix3, Matrix4, Vector3 } from 'three'
import type { ClipBinding, ClipChannel, ClipData, ClipNode, SourceClip } from './clip-data'
import { at, type accessor } from './gltf-accessor'

type Path = ClipChannel['path']
type FloatKind = 'SCALAR'|'VEC3'|'VEC4'
type Read = (index:number, kind:FloatKind)=>ReturnType<typeof accessor>
export interface ClipDefinition {
  name?:string
  samplers:{input:number;output:number;interpolation?:ClipChannel['interpolation']}[]
  channels:{sampler:number;target:{node:number;path:Path}}[]
}
type Node = Partial<Pick<ClipNode,'matrix'|'rotation'|'scale'|'translation'|'weights'>>
export type Morph = {POSITION:number;NORMAL?:number;TANGENT?:number}
type Mesh = {weights?:number[]; primitives:{targets?:Morph[]}[]}

function restWeights(node:Node,mesh?:Mesh) {
  const size=mesh?.primitives?.[0]?.targets?.length ?? 0
  if (size>128) throw Error('Limit each primitive to 128 morph targets')
  for (const source of [node,mesh]) {
    if (source?.weights===undefined) continue
    checkWeights(source.weights,size)
  }
  return size ? node.weights ?? mesh?.weights ?? Array(size).fill(0) : undefined
}
function checkWeights(weights:number[],size:number) {
  if (!size || !Array.isArray(weights) || weights.length!==size || !weights.every(Number.isFinite))
    throw Error('Invalid glTF rest weights')
}

function checkedNode(index:number, parent:number, node:Node, mesh?:Mesh):ClipNode {
  const {translation=[0,0,0],rotation=[0,0,0,1],scale=[1,1,1],matrix}=node
  if (!translation || !rotation || !scale) throw Error('Invalid animated node transform')
  return {index,parent,translation,rotation,scale,matrix,weights:restWeights(node,mesh)}
}

function trackType(path:Path,node:ClipNode):[FloatKind,number] {
  if (path==='weights' && node.weights) return ['SCALAR',node.weights.length]
  if (node.matrix) throw Error('Animate glTF nodes with separate transforms instead of a matrix')
  if (path==='rotation') return ['VEC4',4]
  if (path==='translation' || path==='scale') return ['VEC3',3]
  throw Error('Unsupported animation target or missing morph targets')
}

function validateTimes(times:Float32Array,cubic:boolean) {
  if (cubic && times.length<2) throw Error('Cubic interpolation requires two or more keys')
  for (let i=0;i<times.length;i++) {
    if (times[i]<0 || (i>0 && times[i]<=times[i-1]))
      throw Error('Expected strictly increasing nonnegative animation times')
  }
}
function validateRotations(values:Float32Array,cubic:boolean) {
  for (let i=cubic?4:0;i<values.length;i+=cubic?12:4) {
    if (Math.abs(Math.hypot(values[i],values[i+1],values[i+2],values[i+3])-1)>1e-4)
      throw Error('Invalid animation quaternion')
  }
}

function readDelta(read:Read,target:Morph,count:number,linear:Matrix3) {
  if (target?.POSITION===undefined) throw Error('Export morph targets with POSITION displacements')
  const p=read(target.POSITION,'VEC3')
  if (p.count!==count) throw Error('Morph positions must match vertex count')
  // Shading is regenerated from deformed triangles. Never apply translation to offsets.
  for (const id of [target.NORMAL,target.TANGENT]) {
    if (id!==undefined && read(id,'VEC3').count!==count) throw Error('Invalid morph direction count')
  }
  const out=new Float32Array(count*3)
  const v=new Vector3()
  for (let i=0;i<count;i++) {
    const b=p.start+i*p.stride
    v.set(p.view.getFloat32(b,true),p.view.getFloat32(b+4,true),p.view.getFloat32(b+8,true))
      .applyMatrix3(linear).toArray(out,3*i)
  }
  if (!out.every(Number.isFinite)) throw Error('Non-finite morph displacement')
  return out
}

function applyDefaults(weights:number[],deltas:Float32Array[],positions:Float32Array,indices?:Uint32Array) {
  for (let k=0;k<weights.length;k++) {
    if (!weights[k]) continue
    const delta=deltas[k]
    for (let i=0;i<positions.length;i+=3) {
      const src=indices ? 3*indices[i/3] : i
      for (let j=0;j<3;j++) positions[i+j]+=weights[k]*delta[src+j]
    }
  }
  if (!positions.every(Number.isFinite)) throw Error('Non-finite rest morph geometry')
}

function invertible(world:Matrix4) {
  const det=world.determinant()
  if (!Number.isFinite(det) || !det || !world.clone().invert().elements.every(Number.isFinite))
    throw Error('Non-invertible animated rest transform')
}

function validTracks(clip:ClipDefinition) {
  if (!Array.isArray(clip.channels) || !clip.channels.length || !Array.isArray(clip.samplers) ||
      !clip.samplers.length || clip.samplers.length>4096)
    throw Error('Invalid glTF animation channels or samplers')
}

/** Budgets are charged per use, even when accessors are reused across nodes or clips. */
export function clipImport(definitions:ClipDefinition[]|undefined,read:Read) {
  if (definitions===undefined) return
  if (!Array.isArray(definitions) || definitions.length>32) throw Error('Invalid animation list or more than 32 clips')
  if (!definitions.length) return
  let components=1_500_000, channelBudget=4096
  let targetVertices=2_000_000, targetCorners=12_000_000
  const nodes=new Map<number,ClipNode>()
  const bindings:ClipBinding[]=[]
  function floats(id:number,kind:FloatKind) {
    const a=read(id,kind)
    const size=kind==='SCALAR'?1:kind==='VEC3'?3:4
    components-=a.count*size
    if (components<0) throw Error('Animation keyframe budget exceeded')
    const out=new Float32Array(size*a.count)
    for (let i=0;i<a.count;i++)
      for (let j=0;j<size;j++) out[i*size+j]=a.view.getFloat32(a.start+i*a.stride+4*j,true)
    if (!out.every(Number.isFinite)) throw Error('Non-finite animation keyframe')
    return out
  }
  function parseClip(clip:ClipDefinition,index:number):SourceClip {
    validTracks(clip)
    channelBudget-=clip.channels.length
    if (channelBudget<0) throw Error('Animation channel budget exceeded')
    let duration=0
    const targets=new Set<string>()
    const channels=clip.channels.map(({sampler,target}):ClipChannel=>{
      const {node,path}=target
      const dest=nodes.get(node)
      if (!dest) throw Error('Animation node outside the active scene')
      const [kind,size]=trackType(path,dest)
      const key=node+'/'+path
      if (targets.has(key)) throw Error('Duplicate glTF animation channel')
      targets.add(key)
      const {input,output,interpolation='LINEAR'}=at(clip.samplers,sampler)
      if (interpolation!=='LINEAR' && interpolation!=='STEP' && interpolation!=='CUBICSPLINE')
        throw Error('Unsupported animation interpolation')
      const cubic=interpolation==='CUBICSPLINE'
      const times=floats(input,'SCALAR'),values=floats(output,kind)
      validateTimes(times,cubic)
      if (values.length!==times.length*size*(cubic?3:1)) throw Error('Animation output count mismatch')
      if (path==='rotation') validateRotations(values,cubic)
      duration=Math.max(duration,times[times.length-1])
      return {node,path,interpolation,times,values}
    })
    if (!(duration>0)) throw Error('Animation has no duration')
    const name=typeof clip.name==='string' && clip.name.trim().slice(0,128) || 'Clip '+(index+1)
    return {name,duration,channels}
  }
  return {
    node(index:number,parent:number,node:Node,mesh?:Mesh) {
      nodes.set(index,checkedNode(index,parent,node,mesh))
    },
    bind(id:string,index:number,world:Matrix4,positions:Float32Array,count:number,targets?:Morph[],indices?:Uint32Array) {
      invertible(world)
      const binding:ClipBinding={id,node:index,rest:world.toArray()}
      bindings.push(binding)
      const weights=nodes.get(index)!.weights
      if ((targets?.length??0)!==(weights?.length??0)) throw Error('Inconsistent morph counts on mesh')
      if (!weights || !targets) return
      targetVertices-=count*weights.length
      targetCorners-=positions.length/3*weights.length
      if (targetVertices<0 || targetCorners<0) throw Error('Morph target budget exceeded')
      const linear=new Matrix3().setFromMatrix4(world)
      const deltas=targets.map(target=>readDelta(read,target,count,linear))
      binding.deltas=deltas
      binding.indices=indices
      applyDefaults(weights,deltas,positions,indices)
    },
    finish():ClipData {
      return {nodes:[...nodes.values()],bindings,clips:definitions.map(parseClip)}
    },
  }
}
