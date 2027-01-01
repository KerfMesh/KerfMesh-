export interface View { buffer:number; byteOffset?:number; byteLength:number; byteStride?:number }
export interface Accessor {
  bufferView:number; byteOffset?:number; type:string; componentType:number
  count:number; sparse?:unknown; normalized?:boolean
}
export function nat(n:number) { return Number.isSafeInteger(n) && n >= 0 }
export function at<T>(items:T[], index:number) {
  if (!nat(index) || index >= items.length || !items[index]) throw Error('Invalid glTF reference')
  return items[index]
}

type Kind='position'|'index'|'uv'|'SCALAR'|'VEC3'|'VEC4'
type Tables={accessors:Accessor[]; bufferViews:View[]}

function componentSize(type:number) {
  if (type===5121) return 1
  if (type===5123) return 2
  if (type===5125 || type===5126) return 4
  throw Error('Unsupported glTF component type')
}

function validKind(a:Accessor, kind:Kind) {
  const float=a.componentType===5126 && !a.normalized
  if (kind==='index') return a.type==='SCALAR' && a.componentType!==5126 && !a.normalized
  if (kind==='uv') return a.type==='VEC2' && (float || normalizedUV(a))
  return float && a.type===(kind==='position'?'VEC3':kind)
}
function normalizedUV(a:Accessor) {
  return (a.componentType===5121 || a.componentType===5123) && a.normalized===true
}

function sizeOf(kind:Kind, component:number) {
  if (kind==='position' || kind==='VEC3') return 12
  if (kind==='VEC4') return 16
  if (kind==='uv') return 2*component
  return component
}

function aligned(a:Accessor,view:DataView,start:number,component:number) {
  return nat(start) && start%component===0 && view.byteOffset%component===0 && nat(a.count) && a.count>0
}

/** All streams share byte bounds, alignment and component checks before any reads. */
export function accessor(model:Tables, views:DataView[], index:number, kind:Kind) {
  const a = at(model.accessors,index)
  const view = at(views,a.bufferView)
  const component = componentSize(a.componentType)
  if (a.sparse || !validKind(a,kind)) throw Error('Unsupported glTF ' + kind + ' accessor')
  const step = sizeOf(kind,component)
  const stride = model.bufferViews[a.bufferView].byteStride ?? step
  const start = a.byteOffset ?? 0
  if (!aligned(a,view,start,component))
    throw Error('Invalid glTF accessor range or alignment')
  if (stride < step || (kind==='index' && stride !== step) || start + (a.count-1)*stride + step > view.byteLength)
    throw Error('Invalid glTF accessor range or alignment')
  return {view,start,stride,count:a.count,component}
}
