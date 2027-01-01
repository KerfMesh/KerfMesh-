import { BufferAttribute, Box3, Frustum, Matrix4, Mesh, Vector3, type Plane, type OrthographicCamera, type Scene } from 'three'
import type { BaseMap, Surface } from './texture'
import { coverage, pixel } from './surface'
import type { CapPaint } from './section-layer'
import type { Stroke } from './display-mode'
import {opaquePass,plain} from './opaque'
import {panelHighlight,type contactShade} from './closeup'
import type { Part } from './document'

function sample(map:BaseMap, uv:Float32Array, i:number, u:number, v:number) {
  return pixel(map,(1-u-v)*uv[i]+u*uv[i+2]+v*uv[i+4],
    (1-u-v)*uv[i+1]+u*uv[i+3]+v*uv[i+5])
}

// Only one triangle owns a shared edge during a transparent pass.
function inclusive(dx:number,dy:number,sign:number) {
  return dy*sign < 0 || (dy===0 && dx*sign>0)
}

function stripe(t:number) {
  const f = Math.max(0,Math.min(1,(1.16-Math.abs(t-10*Math.round(t/10)))/.84))
  return f*f*(3-2*f)
}

/** Draw a flat-shaded triangle into a shared, orthographic depth buffer. */
export function rasterize(image: ImageData, depth: Float32Array, a: Vector3, b: Vector3, c: Vector3,
  shade: number, da = 0, db = 0, dc = 0, green = shade, blue = shade, specular = 0,
  map?:BaseMap, uv?:Float32Array, offset = 0,
  surface?:Surface, surfaceUV?:Float32Array, highlight = 0,
  line?:Stroke, flags?:ArrayLike<number>, outline=0, concealed=false, cap?:CapPaint,
) {
  const { width, height, data } = image
  const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y
  const area = bx * cy - by * cx
  if (Math.abs(area) < 1e-9) return
  const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)))
  const right = Math.min(width - 1, Math.floor(Math.max(a.x, b.x, c.x)))
  const top = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)))
  const bottom = Math.min(height - 1, Math.floor(Math.max(a.y, b.y, c.y)))
  if (left>right || top>bottom) return
  const du = cy / area, dv = -by / area
  const wire = line?.mode==='wireframe'
  const ink = line?.rgb ?? 0
  const vertex = offset/2
  // Multiply each barycentric coordinate by the altitude to its opposite side.
  const ha = line && (wire || flags?.[vertex] || (outline & 1)) ? Math.abs(area)/Math.hypot(cx-bx,cy-by) : 0
  const hb = line && (wire || flags?.[vertex+1] || (outline & 2)) ? Math.abs(area)/Math.hypot(cx,cy) : 0
  const hc = line && (wire || flags?.[vertex+2] || (outline & 4)) ? Math.abs(area)/Math.hypot(bx,by) : 0
  const drawing = line?.drawing
  const cutX = (db-da)*du+(dc-da)*dv
  const cutY = ((dc-da)*bx-(db-da)*cx)/area
  const cutSlope = drawing ? Math.hypot(cutX,cutY) : 0
  const blend = !drawing && surface?.alphaMode === 'BLEND'
  const ab = blend && !inclusive(bx,by,area)
  const ac = blend && !inclusive(-cx,-cy,area)
  const bc = blend && !inclusive(cx-bx,cy-by,area)
  for (let y = top; y <= bottom; y++) {
    let u = ((left - a.x) * cy - (y - a.y) * cx) / area
    let v = ((y - a.y) * bx - (left - a.x) * by) / area
    for (let x = left; x <= right; x++, u += du, v += dv) {
      if (u < -1e-8 || v < -1e-8 || u + v > 1.00000001) continue
      // Signed plane distances interpolate linearly under orthographic projection.
      const planeDistance = da + u * (db - da) + v * (dc - da)
      if (planeDistance < 0) continue
      let z = a.z + u * (b.z - a.z) + v * (c.z - a.z)
      const i = y * width + x
      if (z < -1 || z > 1) continue
      if (cap) {
        if (z>=depth[i]) continue
        depth[i]=z
        const along = (height-y-.5)*cap.direction
        let w = cap.fill==='solid' ? 0 : stripe((x+.5+along)/cap.ratio)
        if (cap.fill==='cross') w=Math.max(w,stripe((x+.5-along)/cap.ratio))
        data[4*i] = shade*(1-w)+(cap.ink>>16)*w
        data[4*i+1] = green*(1-w)+((cap.ink>>8)&255)*w
        data[4*i+2] = blue*(1-w)+(cap.ink&255)*w
        data[4*i+3] = 255
        continue
      }
      if (drawing && line) {
        // Compare both passes at buffer precision so a face cannot hide itself.
        z = Math.fround(z)
        if (concealed ? z<=depth[i] : z>=depth[i]) continue
        if (surface && surface.alphaMode!=='OPAQUE' &&
            !coverage(surface,map && uv ? map.image.data[sample(map,uv,offset,u,v)+3] : 255)) continue
        const dA = ha ? (1-u-v)*ha : Infinity
        const dB = hb ? u*hb : Infinity
        const dC = hc ? v*hc : Infinity
        const nearest = Math.min(dA,dB,dC,cutSlope ? planeDistance/cutSlope : Infinity)
        const k = i*4
        if (concealed) {
          if (nearest>line.width*.8) continue
          const horizontal = nearest===dA ? Math.abs(cx-bx)>Math.abs(cy-by)
            : nearest===dB ? Math.abs(cx)>Math.abs(cy)
            : nearest===dC ? Math.abs(bx)>Math.abs(by) : Math.abs(cutX)<Math.abs(cutY)
          if (((horizontal ? x : height-1-y)+.5)/drawing.ratio%9>=5) continue
          const combine = drawing.dark ? Math.max : Math.min
          data[k] = combine(data[k],drawing.dash>>16)
          data[k+1] = combine(data[k+1],(drawing.dash>>8)&255)
          data[k+2] = combine(data[k+2],drawing.dash&255)
        } else {
          const t = Math.max(0,Math.min(1,line.width+.5-nearest))
          const w = t*t*(3-2*t)
          depth[i] = z
          data[k] = (drawing.paper>>16)*(1-w)+(drawing.ink>>16)*w
          data[k+1] = ((drawing.paper>>8)&255)*(1-w)+((drawing.ink>>8)&255)*w
          data[k+2] = (drawing.paper&255)*(1-w)+(drawing.ink&255)*w
          data[k+3] = 255
        }
        continue
      }
      if (!wire && z >= depth[i]) continue
      if (blend && ((ab && v<1e-8) || (ac && u<1e-8) || (bc && 1-u-v<1e-8))) continue
      let weight = 0, strokeRGB = ink
      if (line) {
        const distance = Math.min(ha ? (1-u-v)*ha : Infinity,hb ? u*hb : Infinity,hc ? v*hc : Infinity)
        if (wire) {
          const feature = Math.min(flags?.[vertex] ? (1-u-v)*ha : Infinity,
            flags?.[vertex+1] ? u*hb : Infinity,flags?.[vertex+2] ? v*hc : Infinity)
          // Keep the structural wires in front of the lighter tessellation.
          z = z*.5-.5
          if (feature>line.width) {
            z += 1
            if (distance>line.width*.52) continue
            strokeRGB = line.meshRGB
          }
          if (z>=depth[i]) continue
        }
        const t = Math.max(0,Math.min(1,line.width+.5-distance))
        weight = wire ? 1 : t*t*(3-2*t)
      }
      let red = shade, g = green, bValue = blue, alpha = 255, shine = specular
      if (map && uv) {
        const rgba = map.image.data
        const p = sample(map,uv,offset,u,v)
        alpha = rgba[p+3]
        red *= rgba[p]/255
        g *= rgba[p+1]/255
        bValue *= rgba[p+2]/255
      }
      let opacity = 1
      if (surface) {
        opacity = coverage(surface,alpha)
        if (!opacity) continue
        let {metallic,roughness} = surface
        if (surface.map && surfaceUV) {
          const p = sample(surface.map,surfaceUV,offset,u,v)
          metallic *= surface.map.image.data[p+2]/255
          roughness *= surface.map.image.data[p+1]/255
        }
        // Approximate the width and tint of a studio highlight without a per-pixel power.
        const width = .006 + .24*roughness*roughness
        const lobe = width/(width+1-highlight)
        const strength = (1-.68*roughness)*lobe*lobe
        const tint = 1 - .36*metallic + metallic*strength
        red *= tint
        g *= tint
        bValue *= tint
        shine = (1-metallic)*strength*88
      }
      if (weight) {
        red = (red+shine)*(1-weight)+(strokeRGB>>16)*weight
        g = (g+shine)*(1-weight)+((strokeRGB>>8)&255)*weight
        bValue = (bValue+shine)*(1-weight)+(strokeRGB&255)*weight
        shine = 0
      }
      const k = i*4
      if (blend) {
        const behind = (1-opacity)*data[k+3]/255
        const out = opacity+behind
        data[k] = (Math.min(255,red+shine)*opacity + data[k]*behind)/out
        data[k+1] = (Math.min(255,g+shine)*opacity + data[k+1]*behind)/out
        data[k+2] = (Math.min(255,bValue+shine)*opacity + data[k+2]*behind)/out
        data[k+3] = out*255
      } else {
        depth[i] = z
        data[k] = red + shine
        data[k+1] = g + shine
        data[k+2] = bValue + shine
        data[k+3] = 255
      }
    }
  }
}

// At a subpixel bevel the two incident triangles can both miss the pixel
// centre. Fill contour gaps only on the nearer side of a depth jump.
function contours(image:ImageData,depth:Float32Array,camera:OrthographicCamera,ink:number) {
  const {width,height,data} = image
  const limit = 6*(camera.top-camera.bottom)/(camera.zoom*height*(camera.far-camera.near))
  function jump(a:number,b:number) {
    return !Number.isFinite(a+b) || Math.max(a,b)-Math.abs(Math.min(a,b))>limit
  }
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
    const i = y*width+x
    if (!Number.isFinite(depth[i])) continue
    const z = depth[i]
    if (jump(x ? depth[i-1]-z : 0,x+1<width ? depth[i+1]-z : 0) ||
        jump(y ? depth[i-width]-z : 0,y+1<height ? depth[i+width]-z : 0)) {
      data[4*i] = ink>>16
      data[4*i+1] = (ink>>8)&255
      data[4*i+2] = ink&255
    }
  }
}

/** CPU fallback for the viewer's non-indexed orthographic mesh scene. */
export function softwareRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas unavailable')
  let image: ImageData | undefined, ratio = 1
  let depth = new Float32Array()
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), normal = new Vector3(), edge = new Vector3()
  const light = new Vector3(-0.45, 0.8, 0.55).normalize()
  const opaque=opaquePass(light)
  const half = light.clone().add(new Vector3(0,0,1)).normalize()
  const proxies=new WeakMap<Float32Array,BufferAttribute>()
  const translation=new Matrix4()
  const sorted:Mesh[] = []
  const distances = new WeakMap<Mesh,number>()
  const modelView = new Matrix4(), projection = new Matrix4(), screen = new Matrix4()
  const worldBox = new Box3(), frustum = new Frustum(), clip = new Matrix4()
  return {
    clippingPlanes: [] as Plane[],
    getPixelRatio:()=>ratio,
    setSize(w: number, h: number) {
      ratio = Math.min(devicePixelRatio, 1.5, Math.sqrt(1500000 / (w * h)))
      const width = Math.max(1, Math.round(w * ratio)), height = Math.max(1, Math.round(h * ratio))
      if (image?.width === width && image.height === height) return
      canvas.width = width
      canvas.height = height
      image = ctx.createImageData(width, height)
      depth = new Float32Array(width * height)
      projection.makeScale(width / 2, -height / 2, 1).setPosition((width - 1) / 2, (height - 1) / 2, 0)
    },
    render(scene: Scene, camera: OrthographicCamera, navigationSelection?:string,contact?:typeof contactShade) {
      if (!image) return 0
      let reduced=0
      image.data.fill(0)
      depth.fill(Infinity)
      scene.updateMatrixWorld()
      camera.updateMatrixWorld()
      screen.multiplyMatrices(projection,camera.projectionMatrix)
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      const cut = this.clippingPlanes[0]?.clone().applyMatrix4(camera.matrixWorldInverse)
      let drawing:Stroke|undefined
      sorted.length = 0
      for (const mesh of scene.children) {
        if (!(mesh instanceof Mesh) || !mesh.visible) continue
        // Use the entire transformed box, including parts that straddle
        // the viewport or section plane. Visibility and picking stay intact.
        const bounds=mesh.geometry.boundingBox
        if (bounds && mesh.frustumCulled) {
          worldBox.copy(bounds).applyMatrix4(mesh.matrixWorld)
          if (!frustum.intersectsBox(worldBox)) continue
          const plane=this.clippingPlanes[0]
          if (plane && !mesh.material.userData?.cap) {
            const {min,max}=worldBox, n=plane.normal
            a.set(n.x>=0?max.x:min.x,n.y>=0?max.y:min.y,n.z>=0?max.z:min.z)
            if (plane.distanceToPoint(a)<0) continue
          }
        }
        if (mesh.material.userData?.stroke?.drawing) {
          drawing = mesh.material.userData.stroke
          drawMesh(mesh,image,0)
          if (mesh.material.userData.stroke.mode==='hlv') sorted.push(mesh)
        } else if (mesh.material.transparent) {
          if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
          const z = a.copy(mesh.geometry.boundingSphere.center).applyMatrix4(mesh.matrixWorld)
            .applyMatrix4(camera.matrixWorldInverse).z
          distances.set(mesh,z)
          sorted.push(mesh)
        } else drawMesh(mesh,image,0)
      }
      if (drawing?.drawing) {
        for (const mesh of sorted) drawMesh(mesh,image,0,true)
        contours(image,depth,camera,drawing.drawing.ink)
        sorted.length = 0
      }
      // Match the WebGL object order and two-sided transparent passes.
      sorted.sort((a,b)=>distances.get(a)!-distances.get(b)!)
      for (const mesh of sorted) {
        drawMesh(mesh,image,-1)
        drawMesh(mesh,image,1)
      }
      sorted.length = 0
      contact?.(image,depth,Math.abs(screen.elements[0]/screen.elements[10]))
      ctx.putImageData(image,0,0)
      return reduced
      function drawMesh(mesh:Mesh, target:ImageData, side:number, concealed=false) {
        if (Array.isArray(mesh.material) || !('color' in mesh.material)) return
        const material = mesh.material as import('./display-material').DisplayMaterial
        const surface:Surface|undefined = material.userData.surface
        let positions = mesh.geometry.getAttribute('position')
        const cap:CapPaint|undefined = material.userData.cap
        const stroke:Stroke|undefined = material.userData.stroke
        const line = stroke?.mode==='shaded' ? undefined : stroke
        const flags = mesh.geometry.getAttribute('kmEdge')?.array
        const adjacent = line?.drawing && mesh.geometry.getAttribute('kmAdjacent')?.array
        const rgb = material.color.getHex()
        const red = rgb >> 16, green = (rgb>>8)&255, blue = rgb&255
        const part = mesh.userData as Part
        const map = material.map ? part.appearance?.map : undefined
        modelView.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld)
        // Navigation proxies never replace the full geometry for picking.
        if (navigationSelection!==undefined && part.navigation && part.repeat &&
            mesh.name!==navigationSelection && !line && !cap && !cut && !side &&
            !map && !surface?.map && mesh.geometry.boundingBox) {
          const size=mesh.geometry.boundingBox.getSize(edge).length()
          if (size*Math.abs(screen.elements[0])<=48*ratio) {
            let attr=proxies.get(part.navigation)
            if (!attr) {
              attr=new BufferAttribute(part.navigation,3)
              proxies.set(part.navigation,attr)
            }
            positions=attr
            modelView.multiply(translation.makeTranslation(...part.repeat.offset))
            reduced++
          }
        }
        if(plain(positions,modelView,line,cap,cut,side,map,surface,part.uv))
          return opaque(target,depth,positions.array as Float32Array,modelView,screen,rgb,map,part.uv)
        for (let i = 0; i < positions.count; i += 3) {
          a.fromBufferAttribute(positions, i).applyMatrix4(modelView)
          b.fromBufferAttribute(positions, i + 1).applyMatrix4(modelView)
          c.fromBufferAttribute(positions, i + 2).applyMatrix4(modelView)
          const plane=cap?undefined:cut
          const da=plane?.distanceToPoint(a)??0,db=plane?.distanceToPoint(b)??0,dc=plane?.distanceToPoint(c)??0
          if (Math.max(da,db,dc)<0) continue
          // Skip projections that miss every integer row or column.
          const s=screen.elements
          const ax=a.x*s[0]+s[12], bx=b.x*s[0]+s[12], cx=c.x*s[0]+s[12]
          if (Math.ceil(Math.min(ax,bx,cx))>Math.max(ax,bx,cx)) continue
          const ay=a.y*s[5]+s[13], by=b.y*s[5]+s[13], cy=c.y*s[5]+s[13]
          if (Math.ceil(Math.min(ay,by,cy))>Math.max(ay,by,cy)) continue
          normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize()
          if (side && normal.z*side <= 0) continue
          let outline = 0
          if (adjacent) {
            const eye = modelView.elements
            for (let j=0;j<3;j++) {
              if (flags?.[i+j]) continue
              const k = 3*(i+j)
              const facing = adjacent[k]*eye[2]+adjacent[k+1]*eye[6]+adjacent[k+2]*eye[10]
              if (normal.z>=0 ? facing<=1 : facing>=-1) outline |= 1<<j
            }
          }
          if (normal.z < 0) normal.negate()
          const diffuse = cap ? 1 : 0.42 + 0.68 * Math.max(0, light.dot(normal))
          rasterize(target,depth,a.set(ax,ay,a.z*s[10]+s[14]),b.set(bx,by,b.z*s[10]+s[14]),c.set(cx,cy,c.z*s[10]+s[14]),
            red*diffuse, da, db, dc, green*diffuse, blue*diffuse, surface ? 0 : 18*normal.z**12, map, part.uv, 2*i,
            surface,part.surfaceUV,panelHighlight(material,normal,half),line,flags,outline,concealed,cap)
        }
      }
    },
    dispose() {
      image = undefined
      depth = new Float32Array()
    },
  }
}
