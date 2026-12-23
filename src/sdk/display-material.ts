import { ClampToEdgeWrapping, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter,
  MeshPhongMaterial, MeshStandardMaterial, MirroredRepeatWrapping, RepeatWrapping,
  SRGBColorSpace, NoColorSpace, EquirectangularReflectionMapping } from 'three'
import type { Part } from './document'
import type { BaseMap, Wrap } from './texture'

export type DisplayMaterial = MeshPhongMaterial | MeshStandardMaterial

function wrap(w:Wrap) {
  return w === 33071 ? ClampToEdgeWrapping : w === 33648 ? MirroredRepeatWrapping : RepeatWrapping
}

// A small analytic lighting environment gives polished metals something to reflect.
export function studioLight() {
  const data = new Uint8Array(256*128*4)
  for (let y=0;y<128;y++) for (let x=0;x<256;x++) {
    const panel = (y>63 && y<99 && ((x>22 && x<58) || (x>140 && x<160))) || y>109
    const value = panel ? 255 : y<57 ? 24 : y<66 ? 8 : 58
    const i = (y*256+x)*4
    data[i] = data[i+1] = data[i+2] = value
    data[i+3] = 255
  }
  const texture = new DataTexture(data,256,128)
  texture.mapping = EquirectangularReflectionMapping
  texture.magFilter = texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

/** One cache per rendered document. Instances borrow textures until replacement. */
export function materialSet() {
  const textures = [new Map<BaseMap,DataTexture>(),new Map<BaseMap,DataTexture>()]
  function texture(map:BaseMap|undefined, channel:0|1) {
    if (!map) return null
    const existing = textures[channel].get(map)
    if (existing) return existing
    const {image} = map
    const result = new DataTexture(image.data,image.width,image.height)
    result.colorSpace = channel ? NoColorSpace : SRGBColorSpace
    result.channel = channel
    result.flipY = false
    result.wrapS = wrap(map.wrapS)
    result.wrapT = wrap(map.wrapT)
    result.magFilter = LinearFilter
    result.minFilter = LinearMipmapLinearFilter
    result.generateMipmaps = true
    result.needsUpdate = true
    textures[channel].set(map,result)
    return result
  }
  return {
    create(part:Part):DisplayMaterial {
      const material = part.appearance?.surface
        ? new MeshStandardMaterial({side:DoubleSide})
        : new MeshPhongMaterial({side:DoubleSide,specular:0x555555,shininess:38})
      material.userData.baseMap = texture(part.appearance?.map,0)
      material.userData.packed = texture(part.appearance?.surface?.map,1)
      showAppearance(material,part,true,false,false)
      return material
    },
    dispose() {
      for (const cache of textures) {
        for (const texture of cache.values()) texture.dispose()
        cache.clear()
      }
    },
  }
}

export function showAppearance(material:DisplayMaterial, part:Part, enabled:boolean, selected:boolean, dark:boolean) {
  const source = enabled && !selected ? part.appearance : undefined
  const map = source ? material.userData.baseMap : null
  let changed = map !== material.map
  material.map = map
  material.color.setHex(selected ? (dark ? 0xffffff : 0x282828) : source ? source.color : part.shade)
  if (material instanceof MeshStandardMaterial) {
    const surface = source?.surface
    const packed = surface ? material.userData.packed : null
    const blend = surface?.alphaMode === 'BLEND'
    changed ||= material.metalnessMap !== packed || material.transparent !== blend
    material.userData.surface = surface
    material.metalness = surface?.metallic ?? 0
    material.roughness = surface?.roughness ?? .8
    material.metalnessMap = material.roughnessMap = packed
    material.opacity = surface && surface.alphaMode !== 'OPAQUE' ? surface.alpha : 1
    material.alphaTest = surface?.alphaMode === 'MASK' ? surface.cutoff : 0
    material.transparent = blend
    material.depthWrite = !blend
  }
  if (changed) material.needsUpdate = true
}
