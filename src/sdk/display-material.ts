import { ClampToEdgeWrapping, DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter,
  MeshPhongMaterial, MirroredRepeatWrapping, RepeatWrapping, SRGBColorSpace } from 'three'
import type { Part } from './document'
import type { BaseMap, Wrap } from './texture'

function wrap(w:Wrap) {
  return w === 33071 ? ClampToEdgeWrapping : w === 33648 ? MirroredRepeatWrapping : RepeatWrapping
}

/** One cache per rendered document. Instances borrow textures until replacement. */
export function materialSet() {
  const textures = new Map<BaseMap,DataTexture>()
  function texture(map:BaseMap) {
    const existing = textures.get(map)
    if (existing) return existing
    const {image} = map
    const result = new DataTexture(image.data,image.width,image.height)
    result.colorSpace = SRGBColorSpace
    result.flipY = false
    result.wrapS = wrap(map.wrapS)
    result.wrapT = wrap(map.wrapT)
    result.magFilter = LinearFilter
    result.minFilter = LinearMipmapLinearFilter
    result.generateMipmaps = true
    result.needsUpdate = true
    textures.set(map,result)
    return result
  }
  return {
    create(part:Part) {
      const map = part.appearance?.map
      const material = new MeshPhongMaterial({
        color:part.appearance?.color ?? part.shade, side:DoubleSide, specular:0x555555, shininess:38,
        map:map ? texture(map) : null,
      })
      material.userData.baseMap = material.map
      return material
    },
    dispose() {
      for (const map of textures.values()) map.dispose()
      textures.clear()
    },
  }
}

export function showAppearance(material:MeshPhongMaterial, part:Part, enabled:boolean, selected:boolean, dark:boolean) {
  const source = enabled && !selected && part.appearance
  const map = source ? material.userData.baseMap : null
  if (map !== material.map) {
    material.map = map
    material.needsUpdate = true
  }
  material.color.setHex(selected ? (dark ? 0xffffff : 0x282828) : source ? source.color : part.shade)
}
