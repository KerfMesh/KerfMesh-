/** Image rows are sRGB RGBA8, starting at the top left as in glTF. */
export interface Pixels { width:number; height:number; data:Uint8Array<ArrayBuffer> }
export type Wrap = 33071 | 33648 | 10497
export interface BaseMap { image:Pixels; wrapS:Wrap; wrapT:Wrap }
export interface Surface {
  alphaMode:'OPAQUE'|'MASK'|'BLEND'
  alpha:number
  cutoff:number
  metallic:number
  roughness:number
  map?:BaseMap
}
export interface Appearance { name:string; color:number; map?:BaseMap; surface?:Surface }

export function wrapping(value:number = 10497):Wrap {
  if (value === 33071 || value === 33648 || value === 10497) return value
  throw Error('Invalid glTF texture wrapping')
}

// Read dimensions before asking the browser to allocate a decoded image.
export function dimensions(view:DataView) {
  if (view.byteLength >= 24 && view.getUint32(0) === 0x89504e47 &&
      view.getUint32(4) === 0x0d0a1a0a && view.getUint32(8) === 13 && view.getUint32(12) === 0x49484452)
    return {width:view.getUint32(16),height:view.getUint32(20),type:'image/png'}
  if (view.byteLength >= 4 && view.getUint16(0) === 0xffd8) {
    let p = 2
    while (p+4 <= view.byteLength && view.getUint8(p++) === 255) {
      while (p < view.byteLength && view.getUint8(p) === 255) p++
      if (p+3 > view.byteLength) break
      const marker = view.getUint8(p++)
      const length = view.getUint16(p)
      if (length<2 || p+length>view.byteLength || marker === 0xda) break
      if ([0xc0,0xc1,0xc2].includes(marker) && length >= 8)
        return {width:view.getUint16(p+5),height:view.getUint16(p+3),type:'image/jpeg'}
      p += length
    }
  }
  throw Error('Cannot read PNG or JPEG texture dimensions')
}

export type Decode = (view:DataView, info:ReturnType<typeof dimensions>) => Promise<Pixels>

const decode:Decode = async (view,{width,height,type}) => {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function')
    throw Error('Texture decoding requires image bitmap and offscreen canvas support')
  const bytes = new Uint8Array(view.buffer as ArrayBuffer,view.byteOffset,view.byteLength)
  const bitmap = await createImageBitmap(new Blob([bytes],{type}),{imageOrientation:'none',premultiplyAlpha:'none'})
  try {
    if (bitmap.width !== width || bitmap.height !== height) throw Error('Unexpected texture size')
    const canvas = new OffscreenCanvas(width,height)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('Texture canvas unavailable')
    ctx.drawImage(bitmap,0,0)
    const pixels = ctx.getImageData(0,0,width,height)
    canvas.width = canvas.height = 1
    return {width,height,data:new Uint8Array(pixels.data.buffer)}
  } finally { bitmap.close() }
}

/** Decode only referenced maps, serially, once per source image. */
export function imageReader(read:Decode = decode) {
  const cache = new Map<DataView,Pixels>()
  let budget = 8_388_608
  return async (view:DataView) => {
    const cached = cache.get(view)
    if (cached) return cached
    const info = dimensions(view)
    const {width,height} = info
    if (!width || !height || width > 4096 || height > 4096 || width*height > budget || cache.size >= 64)
      throw Error('Texture limit exceeded · 4096 per side, 8 Mi pixels total, 64 images')
    budget -= width*height
    const result = await read(view,info)
    if (result.width !== width || result.height !== height || result.data.length !== 4*width*height)
      throw Error('Invalid decoded texture')
    cache.set(view,result)
    return result
  }
}
