import type { BaseMap, Surface, Wrap } from './texture'

function texel(t:number, wrap:Wrap, size:number) {
  if (wrap === 33071) t = Math.min(1,Math.max(0,t))
  else {
    const whole = Math.floor(t)
    t -= whole
    if (wrap === 33648 && whole%2) t = 1-t
  }
  return Math.min(size-1,Math.floor(t*size))
}

export function pixel(map:BaseMap, s:number, t:number) {
  const {width,height} = map.image
  return 4*(texel(t,map.wrapT,height)*width + texel(s,map.wrapS,width))
}

/** Zero means the fragment contributes neither color nor depth. */
export function coverage(surface:Surface, alphaByte:number) {
  if (surface.alphaMode === 'OPAQUE') return 1
  const value = surface.alpha * (alphaByte / 255)
  return surface.alphaMode === 'MASK' ? Number(value >= surface.cutoff) : value
}

export function pickable(surface?:Surface, map?:BaseMap, uv?:{x:number;y:number}) {
  if (!surface || surface.alphaMode === 'OPAQUE') return true
  const alpha = map && uv ? map.image.data[pixel(map,uv.x,uv.y)+3] : 255
  return coverage(surface,alpha)>0
}
