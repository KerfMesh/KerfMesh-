import { Matrix4, Mesh, Vector3, type Plane, type OrthographicCamera, type Scene } from 'three'
import type { BaseMap, Wrap } from './texture'
import type { Part } from './document'

function texel(t:number, wrap:Wrap, size:number) {
  if (wrap === 33071) t = Math.min(1,Math.max(0,t))
  else {
    const whole = Math.floor(t)
    t -= whole
    if (wrap === 33648 && whole%2) t = 1-t
  }
  return Math.min(size-1,Math.floor(t*size))
}

/** Draw a flat-shaded triangle into a shared, orthographic depth buffer. */
export function rasterize(image: ImageData, depth: Float32Array, a: Vector3, b: Vector3, c: Vector3,
  shade: number, da = 0, db = 0, dc = 0, green = shade, blue = shade, specular = 0,
  map?:BaseMap, uv?:Float32Array, offset = 0,
) {
  const { width, height, data } = image
  const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y
  const area = bx * cy - by * cx
  if (Math.abs(area) < 1e-9) return
  const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)))
  const right = Math.min(width - 1, Math.floor(Math.max(a.x, b.x, c.x)))
  const top = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)))
  const bottom = Math.min(height - 1, Math.floor(Math.max(a.y, b.y, c.y)))
  const du = cy / area, dv = -by / area
  for (let y = top; y <= bottom; y++) {
    let u = ((left - a.x) * cy - (y - a.y) * cx) / area
    let v = ((y - a.y) * bx - (left - a.x) * by) / area
    for (let x = left; x <= right; x++, u += du, v += dv) {
      if (u < -1e-8 || v < -1e-8 || u + v > 1.00000001) continue
      // Signed plane distances interpolate linearly under orthographic projection.
      if (da + u * (db - da) + v * (dc - da) < 0) continue
      const z = a.z + u * (b.z - a.z) + v * (c.z - a.z)
      const i = y * width + x
      if (z < -1 || z > 1 || z >= depth[i]) continue
      depth[i] = z
      let red = shade, g = green, bValue = blue
      if (map && uv) {
        const s = (1-u-v)*uv[offset] + u*uv[offset+2] + v*uv[offset+4]
        const t = (1-u-v)*uv[offset+1] + u*uv[offset+3] + v*uv[offset+5]
        const {width:w,height:h,data:rgba} = map.image
        const p = 4*(texel(t,map.wrapT,h)*w + texel(s,map.wrapS,w))
        red *= rgba[p]/255
        g *= rgba[p+1]/255
        bValue *= rgba[p+2]/255
      }
      data[i*4] = red + specular
      data[i*4+1] = g + specular
      data[i*4+2] = bValue + specular
      data[i * 4 + 3] = 255
    }
  }
}

/** CPU fallback for the viewer's non-indexed orthographic mesh scene. */
export function softwareRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas unavailable')
  let image: ImageData | undefined
  let depth = new Float32Array()
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  const normal = new Vector3(), edge = new Vector3()
  const light = new Vector3(-0.45, 0.8, 0.55).normalize()
  const modelView = new Matrix4(), projection = new Matrix4()
  return {
    clippingPlanes: [] as Plane[],
    setSize(w: number, h: number) {
      const ratio = Math.min(devicePixelRatio, 1.5, Math.sqrt(1500000 / (w * h)))
      const width = Math.max(1, Math.round(w * ratio)), height = Math.max(1, Math.round(h * ratio))
      if (image?.width === width && image.height === height) return
      canvas.width = width
      canvas.height = height
      image = ctx.createImageData(width, height)
      depth = new Float32Array(width * height)
      projection.makeScale(width / 2, -height / 2, 1).setPosition((width - 1) / 2, (height - 1) / 2, 0)
    },
    render(scene: Scene, camera: OrthographicCamera) {
      if (!image) return
      image.data.fill(0)
      depth.fill(Infinity)
      scene.updateMatrixWorld()
      camera.updateMatrixWorld()
      const screen = new Matrix4().multiplyMatrices(projection, camera.projectionMatrix)
      const cut = this.clippingPlanes[0]?.clone().applyMatrix4(camera.matrixWorldInverse)
      for (const mesh of scene.children) {
        if (!(mesh instanceof Mesh) || !mesh.visible) continue
        const positions = mesh.geometry.getAttribute('position')
        const rgb = mesh.material.color.getHex()
        const red = rgb >> 16, green = (rgb>>8)&255, blue = rgb&255
        const part = mesh.userData as Part
        const map = mesh.material.map ? part.appearance?.map : undefined
        modelView.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld)
        for (let i = 0; i < positions.count; i += 3) {
          a.fromBufferAttribute(positions, i).applyMatrix4(modelView)
          b.fromBufferAttribute(positions, i + 1).applyMatrix4(modelView)
          c.fromBufferAttribute(positions, i + 2).applyMatrix4(modelView)
          const da = cut?.distanceToPoint(a) ?? 0
          const db = cut?.distanceToPoint(b) ?? 0
          const dc = cut?.distanceToPoint(c) ?? 0
          if (da < 0 && db < 0 && dc < 0) continue
          normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize()
          if (normal.z < 0) normal.negate()
          const diffuse = 0.42 + 0.68 * Math.max(0, light.dot(normal))
          rasterize(image, depth, a.applyMatrix4(screen), b.applyMatrix4(screen), c.applyMatrix4(screen),
            red*diffuse, da, db, dc, green*diffuse, blue*diffuse, 18*normal.z**12, map, part.uv, 2*i)
        }
      }
      ctx.putImageData(image, 0, 0)
    },
    dispose() {
      image = undefined
      depth = new Float32Array()
    },
  }
}
