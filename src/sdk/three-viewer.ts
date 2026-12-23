import { meshCenter, poseMesh, projectGuide } from './joint-display'
import type { XYZ } from './contracts'
import * as T from 'three'
import { pickable } from './surface'
import { materialSet, showAppearance, studioLight, type DisplayMaterial } from './display-material'
import { turnedFinish } from './turned-finish'
import { sectionPlane } from './inspection'
import { Measurement } from './measurement'
import { CadInspection } from './cad-inspection'
import { softwareRenderer } from './software'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { cubeFaces, direction, type View, type CubeFace } from './camera'
import type { Part } from './document'
import type { Renderer, Reading, DisplayMode, CapReport } from './contracts'
import { installDisplayMode, lineStyle } from './display-mode'
import { HiddenLines, drawingMode } from './hidden-lines'
import { SectionLayer } from './section-layer'
import SectionWorker from './section-worker?worker&inline'
import { EdgeCache } from './edge-cache'
import EdgeWorker from './edge-worker?worker&inline'

function geometry(p: Part) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(p.positions, 3))
  if (p.surfaceUV) g.setAttribute('uv1', new T.BufferAttribute(p.surfaceUV,2))
  if (p.uv) g.setAttribute('uv', new T.BufferAttribute(p.uv, 2))
  if (p.normals) g.setAttribute('normal', new T.BufferAttribute(p.normals, 3))
  else g.computeVertexNormals()
  return g
}
type Mesh = T.Mesh<T.BufferGeometry, DisplayMaterial>

function release(mesh: Mesh): void {
  mesh.geometry.dispose()
  mesh.material.dispose()
}

// Build all resources before removing the existing renderable document.
function stage(parts: Part[]) {
  const materials = materialSet()
  const next: Mesh[] = []
  const bounds = new T.Box3()
  try {
    for (const part of parts) {
      const mesh = new T.Mesh(geometry(part), materials.create(part))
      next.push(mesh)
      if (part.finish === 'turned' && mesh.material instanceof T.MeshPhongMaterial) turnedFinish(mesh.material)
      installDisplayMode(mesh.material)
      mesh.name = part.id
      mesh.userData = part
      bounds.expandByObject(mesh, true)
    }
    if (bounds.isEmpty() || !bounds.getSize(new T.Vector3()).toArray().every(Number.isFinite))
      throw Error('Invalid mesh bounds')
    return { next, bounds, materials }
  } catch (error) {
    materials.dispose()
    next.forEach(release)
    throw error
  }
}

/** Attach a demand-rendered Three.js adapter to the host. */
export function createViewer(
  canvas: HTMLCanvasElement,
  pick: (id: string) => void,
  orient?: (faces: CubeFace[]) => void,
  report?: (result: Reading) => void,
  reportCaps?: (state:CapReport)=>void,
): Renderer {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  const renderer = context
    ? new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
    : softwareRenderer(canvas)
  if (renderer instanceof T.WebGLRenderer) renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera()
  const controls = new OrbitControls(camera, canvas)
  const meshes: Mesh[] = []
  const edges = new EdgeCache()
  const drawing = new HiddenLines()
  const caps = new SectionLayer(scene,draw,()=>new SectionWorker(),reportCaps)
  let display:DisplayMode = 'shaded', selected = '', darkTheme = false, generation = 0
  const updateLine = (mesh:Mesh) => lineStyle(mesh.material,display,mesh.name===selected,darkTheme,renderer.getPixelRatio())
  let palette = materialSet()
  let environment:T.DataTexture|undefined
  const key = new T.DirectionalLight(0xffffff, 2.25)
  key.position.set(4, 7, 2)
  const rim = new T.DirectionalLight(0xffffff, 1.7)
  rim.position.set(-3, 2, -4)
  scene.add(key, rim, new T.HemisphereLight(0xffffff, 0x888888, 1.25))
  const measurement = new Measurement(camera, report)
  const cad = new CadInspection(camera, report)
  let plane: T.Plane | undefined
  const moving = new Map<Mesh, ReturnType<typeof poseMesh>>()
  let projectMotion: (() => void) | undefined
  function rest() {
    for (const mesh of moving.keys()) {
      mesh.position.set(0,0,0)
      mesh.quaternion.identity()
    }
    moving.clear()
    projectMotion = undefined
  }
  const assembled = new T.Box3()
  let span = 1,
    frame = 0
  function draw() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        caps.sync(selected,darkTheme,renderer.getPixelRatio(),display==='wireframe')
        if (renderer instanceof T.WebGLRenderer && drawingMode(display)) {
          drawing.render(renderer,scene,camera,meshes,plane,display==='hlv')
        } else renderer.render(scene, camera)
        orient?.(cubeFaces(camera.quaternion))
        measurement.project()
        cad.project()
        projectMotion?.()
      })
  }
  controls.addEventListener('change', draw)
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    if (display!=='shaded') meshes.forEach(updateLine)
    camera.right = span * Math.max(1, w / h)
    camera.top = span * Math.max(1, h / w)
    camera.left = -camera.right
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    draw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  function fit(view?: View | XYZ) {
    const bounds = new T.Box3()
    meshes.filter((m) => m.visible).forEach((m) => bounds.expandByObject(m, true))
    if (bounds.isEmpty()) return
    const center = bounds.getCenter(new T.Vector3())
    const radius = Math.max(1e-6, bounds.getSize(new T.Vector3()).length() / 2)
    const turned = meshes.every(m => m.userData.finish === 'turned')
    const axis = Array.isArray(view) ? new T.Vector3(...view).normalize()
      : view ? direction(view) : camera.position.clone().sub(controls.target).normalize()
    if (!Number.isFinite(axis.lengthSq()) || !axis.lengthSq()) return
    if (turned && view === 'iso') axis.set(1.04, 1.29, 1.4).normalize()
    camera.position.copy(axis).multiplyScalar(6 * radius).add(center)
    camera.near = 0.001 * radius
    camera.far = 20 * radius
    camera.zoom = 1
    controls.target.copy(center)
    controls.update()
    // Project the bounding box so long diagonal parts also fit the viewport.
    const rotation = new T.Matrix4().makeRotationFromQuaternion(camera.quaternion).transpose()
    const size = bounds.translate(center.negate()).applyMatrix4(rotation).getSize(new T.Vector3())
    span = Math.max(1e-6, size.x, size.y) * 0.62
    // A rotated box overestimates a circular gear's footprint. Fit actual projected
    // vertices for the small sample only. The imported-file framing stays unchanged.
    if (turned) {
      camera.updateMatrixWorld()
      const point = new T.Vector3()
      const transform = new T.Matrix4()
      let extent = 0
      for (const mesh of meshes) {
        if (!mesh.visible) continue
        transform.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld)
        const vertices = mesh.geometry.getAttribute('position')
        for (let i = 0; i < vertices.count; i++) {
          point.fromBufferAttribute(vertices, i).applyMatrix4(transform)
          extent = Math.max(extent, Math.abs(point.x), Math.abs(point.y))
        }
      }
      if (extent > 0) span = extent * 1.21
    }
    resize()
  }
  let start: [number, number] | undefined
  canvas.onpointerdown = (e) => {
    start = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : undefined
  }
  canvas.onpointercancel = () => { start = undefined }
  canvas.onpointermove = (e) => {
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) start = undefined
  }
  canvas.onclick = (e) => {
    if (moving.size || !start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) return
    start = undefined
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    const r = canvas.getBoundingClientRect(),
      ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height),
      camera,
    )
    const hit = ray.intersectObjects<T.Mesh>(meshes.filter((m) => m.visible))
      .find(h => {
        if (plane && plane.distanceToPoint(h.point)<0) return false
        const mesh = h.object as Mesh
        return pickable(mesh.material.userData.surface,mesh.userData.appearance?.map,h.uv)
      })
    if (cad.active) return hit && cad.hit(hit)
    if (!measurement.mode) return pick(hit?.object.name ?? '')
    if (hit) measurement.hit(hit,plane)
  }
  function clear() {
    generation++
    edges.stop()
    display = 'shaded'
    selected = ''
    rest()
    for (const m of meshes) {
      scene.remove(m)
      release(m)
    }
    caps.clear()
    drawing.dispose()
    palette.dispose()
    meshes.length = 0
  }
  return {
    async setDisplayMode(mode) {
      const request = ++generation
      edges.stop()
      if (mode!=='shaded') {
        const complete = await edges.prepare(meshes.map(m=>m.geometry),()=>new EdgeWorker(),drawingMode(mode))
        if (!complete || generation!==request) return false
      }
      display = mode
      meshes.forEach(updateLine)
      draw()
      return true
    },
    center(id) {
      const mesh = meshes.find(m => m.name === id)
      if (!mesh) throw Error('Unknown occurrence')
      return meshCenter(mesh).toArray()
    },
    motion(poses, project, witness) {
      rest()
      for (const pose of poses) {
        const mesh = meshes.find(m => m.name === pose.partId)
        if (mesh?.visible) moving.set(mesh, poseMesh(mesh, pose))
      }
      if (witness && project) {
        const ends = { pivot: new T.Vector3(...witness[0]), tip: new T.Vector3(...witness[1]) }
        projectMotion = () => project([{ ...projectGuide(ends, camera), witness:true }])
        // A finished check changes only the overlay. Don't wait for a slow GPU frame.
        projectMotion()
      } else if (project) {
        projectMotion = () => project([...moving.values()].map(g => projectGuide(g, camera)))
      }
      draw()
    },
    backend: context ? 'WebGL' : 'CPU',
    measure(next, keepFirst = false) {
      cad.reset()
      cad.active = next === 'cad' && !!cad.model && !plane
      measurement.choose(next === 'cad' ? null : next,keepFirst)
    },
    measureMethod(method) {
      measurement.select(method)
    },
    measurePart(id) {
      const mesh = meshes.find(m => m.name === id)
      if (mesh) measurement.part(mesh,plane)
    },
    section(cut) {
      cad.reset()
      cad.active = false
      const next = cut ? sectionPlane(assembled,cut) : undefined
      if (!next || !plane?.equals(next)) measurement.reset()
      plane = next
      renderer.clippingPlanes = plane ? [plane] : []
      const offset = plane && cut ? -plane.constant * plane.normal[cut.axis] : 0
      if (cut) caps.set(meshes,'xyz'.indexOf(cut.axis),offset,cut.fill ?? 'open')
      else caps.clear()
      draw()
      return offset*1000
    },
    load(parts, model) {
      const { next, bounds, materials } = stage(parts)
      cad.reset()
      cad.active = false
      cad.model?.dispose()
      cad.model = model
      clear()
      palette = materials
      scene.environment = context && parts.some(p=>p.appearance?.surface)
        ? environment ??= studioLight() : null
      measurement.choose(null,false)
      plane = undefined
      renderer.clippingPlanes = []
      assembled.copy(bounds)
      for (const mesh of next) {
        meshes.push(mesh)
        scene.add(mesh)
      }
      fit('iso')
    },
    sync(hidden, id, dark, lift, sourceColors = true) {
      selected = id
      darkTheme = dark
      cad.sync(hidden)
      measurement.sync(hidden,lift)
      for (const m of meshes) {
        m.visible = !hidden.has(m.name)
        if (!moving.has(m)) m.position.y = m.userData.lift * lift
        showAppearance(m.material, m.userData as Part, sourceColors, m.name === id, dark)
        updateLine(m)
      }
      draw()
    },
    fit,
    zoom(factor) {
      if (!Number.isFinite(factor) || factor <= 0) return
      camera.zoom = T.MathUtils.clamp(camera.zoom * factor, 0.01, 500)
      camera.updateProjectionMatrix()
      draw()
    },
    size(id) {
      const box = new T.Box3()
      for (const m of meshes) if (id ? m.name === id : m.visible) box.expandByObject(m, true)
      return box.getSize(new T.Vector3()).multiplyScalar(1000).toArray()
    },
    dispose() {
      cad.reset()
      cad.model?.dispose()
      measurement.reset()
      canvas.onpointerdown = canvas.onpointermove = canvas.onpointercancel = canvas.onclick = null
      cancelAnimationFrame(frame)
      observer.disconnect()
      controls.dispose()
      clear()
      environment?.dispose()
      renderer.dispose()
    },
  }
}
