import * as T from 'three'
import { sectionPlane, type Metric, type Snap, type Section, type Reading } from './inspection'
import { Measurement } from './measurement'
export type { Metric, Snap, Section, Reading } from './inspection'
import { softwareRenderer } from './software'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import WorkerClass from './worker?worker&inline'
import { cubeFaces, direction, type View, type CubeFace } from './camera'
export type { View, CubeFace } from './camera'
import type { Part } from './document'
export { Assembly, structure, type Part } from './document'
export { sample } from './sample'
export interface Renderer {
  /** Graphics backend currently attached to the viewport. */
  readonly backend: 'WebGL' | 'CPU'
  load(parts: Part[]): void
  sync(hidden: Set<string>, id: string, dark: boolean, lift: number): void
  /** Frame visible parts, retaining the orbit angle unless a preset is supplied. */
  fit(view?: View): void
  /** Begin or reset a two-point reading, or return to selection with null. */
  measure(mode: Snap | null, keepFirst?: boolean): void
  /** Switch the dimension between minimum and perpendicular distances for the same pair. */
  measureMethod(method: Metric): void
  /** Select a visible part as a measurement target. */
  measurePart(id: string): void
  /** Set the world cut and return its coordinate in millimetres. Null removes the cut. */
  section(cut: Section | null): number
  size(id: string): number[]
  dispose(): void
}
/** Parse a local mesh with a cancellable worker. */
export async function read(file: File, scale: number, signal: AbortSignal): Promise<Part[]> {
  if (file.size > 25 * 1024 * 1024) throw Error('Prototype input limit is 25 MiB')
  const format = file.name.split('.').pop()?.toLowerCase()
  if (!['glb', 'stl'].includes(format ?? '')) throw Error('Choose STL or GLB')
  const bytes = await file.arrayBuffer()
  signal.throwIfAborted()
  const worker = new WorkerClass()
  return new Promise<Part[]>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(Error('Cancelled')), { once: true })
    worker.onmessage = ({ data }) => (data.parts ? resolve(data.parts) : reject(Error(data.error)))
    worker.onerror = (e) => reject(Error(e.message || 'Worker unavailable'))
    worker.postMessage({ bytes, format, name: file.name, scale }, [bytes])
  }).finally(() => worker.terminate())
}
function geometry(p: Part) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(p.positions, 3))
  if (p.normals) g.setAttribute('normal', new T.BufferAttribute(p.normals, 3))
  else g.computeVertexNormals()
  return g
}
/** Attach a demand-rendered Three.js adapter to the host. */
export function createViewer(
  canvas: HTMLCanvasElement,
  pick: (id: string) => void,
  orient?: (faces: CubeFace[]) => void,
  report?: (result: Reading) => void,
): Renderer {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  const renderer = context
    ? new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
    : softwareRenderer(canvas)
  if (renderer instanceof T.WebGLRenderer) renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera()
  const controls = new OrbitControls(camera, canvas)
  const meshes: T.Mesh<T.BufferGeometry, T.MeshPhongMaterial>[] = []
  const key = new T.DirectionalLight(0xffffff, 2.25)
  key.position.set(4, 7, 2)
  const rim = new T.DirectionalLight(0xffffff, 1.7)
  rim.position.set(-3, 2, -4)
  scene.add(key, rim, new T.HemisphereLight(0xffffff, 0x888888, 1.25))
  const measurement = new Measurement(camera, report)
  let plane: T.Plane | undefined
  const assembled = new T.Box3()
  let span = 1,
    frame = 0
  function draw() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        renderer.render(scene, camera)
        orient?.(cubeFaces(camera.quaternion))
        measurement.project()
      })
  }
  controls.addEventListener('change', draw)
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.right = span * Math.max(1, w / h)
    camera.top = span * Math.max(1, h / w)
    camera.left = -camera.right
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    draw()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  function fit(view?: View) {
    const bounds = new T.Box3()
    meshes.filter((m) => m.visible).forEach((m) => bounds.expandByObject(m, true))
    if (bounds.isEmpty()) return
    const center = bounds.getCenter(new T.Vector3())
    const radius = Math.max(1e-6, bounds.getSize(new T.Vector3()).length() / 2)
    const axis = view ? direction(view) : camera.position.clone().sub(controls.target).normalize()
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
    if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) return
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
      .find(h => !plane || plane.distanceToPoint(h.point) >= 0)
    if (!measurement.mode) return pick(hit?.object.name ?? '')
    if (hit) measurement.hit(hit,plane)
  }
  function clear() {
    for (const m of meshes) {
      scene.remove(m)
      m.geometry.dispose()
      m.material.dispose()
    }
    meshes.length = 0
  }
  return {
    backend: context ? 'WebGL' : 'CPU',
    measure(next, keepFirst = false) {
      measurement.choose(next,keepFirst)
    },
    measureMethod(method) {
      measurement.select(method)
    },
    measurePart(id) {
      const mesh = meshes.find(m => m.name === id)
      if (mesh) measurement.part(mesh,plane)
    },
    section(cut) {
      plane = cut ? sectionPlane(assembled, cut) : undefined
      renderer.clippingPlanes = plane ? [plane] : []
      measurement.reset()
      draw()
      return plane && cut ? -plane.constant * plane.normal[cut.axis] * 1000 : 0
    },
    load(parts) {
      clear()
      measurement.choose(null,false)
      plane = undefined
      renderer.clippingPlanes = []
      assembled.makeEmpty()
      for (const p of parts) {
        const m = new T.Mesh(
          geometry(p),
          new T.MeshPhongMaterial({
            color: p.shade,
            side: T.DoubleSide,
            specular: 0x555555,
            shininess: 38,
          }),
        )
        m.name = p.id
        m.userData = p
        meshes.push(m)
        scene.add(m)
        assembled.expandByObject(m, true)
      }
      fit('iso')
    },
    sync(hidden, id, dark, lift) {
      measurement.sync(hidden,lift)
      for (const m of meshes) {
        m.visible = !hidden.has(m.name)
        m.position.y = m.userData.lift * lift
        m.material.color.setHex(m.name === id ? (dark ? 0xffffff : 0x282828) : m.userData.shade)
        m.material.wireframe = false
      }
      draw()
    },
    fit,
    size(id) {
      const box = new T.Box3()
      for (const m of meshes) if (id ? m.name === id : m.visible) box.expandByObject(m, true)
      return box.getSize(new T.Vector3()).multiplyScalar(1000).toArray()
    },
    dispose() {
      measurement.reset()
      canvas.onpointerdown = canvas.onpointermove = canvas.onpointercancel = canvas.onclick = null
      cancelAnimationFrame(frame)
      observer.disconnect()
      controls.dispose()
      clear()
      renderer.dispose()
    },
  }
}
