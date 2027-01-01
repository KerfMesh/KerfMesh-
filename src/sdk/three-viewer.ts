import { applyClipFrame } from './clip-display'
import { meshCenter, poseMesh, projectGuide, applyPoses } from './joint-display'
import { closeup } from './closeup'
import * as T from 'three'
import { pickable } from './surface'
import { materialSet, showAppearance, studioLight } from './display-material'
import { inspectionLayer, type InstanceBatches } from './instance-batches'
import { NavigationPulse } from './navigation-detail'
import { DrawMeter } from './draw-stats'
import { stage, stageInSteps, release, modelBounds, type Mesh } from './mesh-stage'
import { reading, sectionPlane } from './inspection'
import { Measurement } from './measurement'
import { CadInspection } from './cad-inspection'
import { softwareRenderer } from './software'
import { validateCamera } from './review-package'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { cubeFaces, direction, type View, type CubeFace } from './camera'
import type { Part } from './document'
import type { XYZ, Renderer, Reading, DisplayMode, CapReport } from './contracts'
import type { BRepSession } from './kernel'
import { lineStyle } from './display-mode'
import { HiddenLines, drawingMode } from './hidden-lines'
import { SectionLayer } from './section-layer'
import SectionWorker from './section-worker?worker&inline'
import { EdgeCache } from './edge-cache'
import EdgeWorker from './edge-worker?worker&inline'

/** Attach a demand-rendered Three.js adapter to the host. */
export function createViewer(
  canvas: HTMLCanvasElement,
  pick: (id: string) => void,
  orient?: (faces: CubeFace[]) => void,
  report?: (result: Reading) => void,
  reportCaps?: (state:CapReport)=>void,
  reportNavigation?:(active:boolean)=>void,
): Renderer {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  const renderer = context
    ? new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
    : softwareRenderer(canvas)
  if (renderer instanceof T.WebGLRenderer) renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const scene = new T.Scene(), camera = new T.OrthographicCamera()
  const controls = new OrbitControls(camera, canvas)
  const meshes: Mesh[] = []
  const meter = new DrawMeter()
  const pulse=new NavigationPulse(draw)
  let navigating=false, simplified=false, allowPreview=true
  let navigationParts=0,reducedDraws=0
  let batches:InstanceBatches|undefined
  let drawCalls:number|undefined
  const edges = new EdgeCache()
  const drawing = new HiddenLines()
  const caps = new SectionLayer(scene,draw,()=>new SectionWorker(),reportCaps)
  let display:DisplayMode = 'shaded', selected = '', darkTheme = false, generation = 0
  const updateLine = (mesh:Mesh) => lineStyle(mesh.material,display,mesh.name===selected,darkTheme,renderer.getPixelRatio())
  let palette = materialSet()
  let environment:T.DataTexture|undefined
  let studio:ReturnType<typeof closeup>|undefined
  const key = new T.DirectionalLight(0xffffff, 2.25), rim = new T.DirectionalLight(0xffffff, 1.7)
  key.position.set(4, 7, 2)
  rim.position.set(-3, 2, -4)
  scene.add(key, rim, new T.HemisphereLight(0xffffff, 0x888888, 1.25))
  const measurement = new Measurement(camera, report)
  const cad = new CadInspection(camera, report)
  let plane: T.Plane | undefined
  const moving = new Map<Mesh, ReturnType<typeof poseMesh>|undefined>()
  let byId: Map<string,Mesh>|undefined
  let projectDimensions:(()=>void)|undefined
  let projectGap:(()=>void)|undefined
  let projectMotion: (() => void) | undefined
  function updateBatches() {
    batches?.sync(display==='shaded' && !plane && !moving.size,selected)
  }
  function rest() {
    for (const mesh of moving.keys()) {
      mesh.position.set(0,0,0)
      mesh.quaternion.identity()
    }
    moving.clear()
    projectMotion = undefined
  }
  const assembled = new T.Box3()
  let span = 1, frame = 0
  function draw() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        const begin=performance.now()
        caps.sync(selected,darkTheme,renderer.getPixelRatio(),display==='wireframe')
        let reduced=false
        if (renderer instanceof T.WebGLRenderer) {
          if (drawingMode(display)) drawing.render(renderer,scene,camera,meshes,plane,display==='hlv')
          else renderer.render(scene,camera)
        } else {
          const preview=pulse.active && canReduce()
          reduced=renderer.render(scene,camera,preview ? selected : undefined,studio?.contact)>0
        }
        if (reduced) reducedDraws++
        if (reduced!==simplified) reportNavigation?.(simplified=reduced)
        meter.record(begin,performance.now())
        drawCalls=renderer instanceof T.WebGLRenderer && display==='shaded' ? renderer.info.render.calls : undefined
        orient?.(cubeFaces(camera.quaternion))
        measurement.project()
        cad.project()
        projectMotion?.()
        projectGap?.()
        projectDimensions?.()
      })
  }
  function canReduce() {
    return allowPreview && navigationParts>0 && display==='shaded' && !plane &&
      !measurement.mode && !cad.active && !moving.size
  }
  function navigate() {
    if (canReduce()) pulse.move()
    draw()
  }
  controls.addEventListener('start',()=>{navigating=true})
  controls.addEventListener('end',()=>{navigating=false})
  controls.addEventListener('change',()=>navigating ? navigate() : draw())
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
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
    pulse.stop()
    const bounds = modelBounds(meshes)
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
    ray.layers.enable(inspectionLayer)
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
    projectDimensions=undefined
    projectGap=undefined
    pulse.stop()
    reducedDraws=navigationParts=0
    generation++
    edges.stop()
    display = 'shaded'
    selected = ''
    rest()
    batches?.dispose()
    batches=undefined
    drawCalls=undefined
    for (const m of meshes) {
      scene.remove(m)
      release(m)
    }
    caps.clear()
    drawing.dispose()
    studio?.dispose(); studio=undefined
    palette.dispose()
    meshes.length = 0; byId=undefined
  }
  function install(prepared:ReturnType<typeof stage>,parts:Part[],model:BRepSession|undefined,startedAtMs:number) {
    const { next, bounds, materials, batches:nextBatches } = prepared
    cad.reset()
    cad.active = false
    cad.model?.dispose()
    cad.model = model
    clear()
    meter.reset(startedAtMs)
    navigationParts=context ? 0 : parts.filter(p=>p.navigation).length
    palette = materials
    batches=nextBatches
    batches?.attach(scene)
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
  }
  return {
    setNavigationPreview(enabled) {
      allowPreview=enabled
      if (!enabled && pulse.active) {
        pulse.stop()
        draw()
      }
    },
    async setDisplayMode(mode) {
      const request = ++generation
      edges.stop()
      if (mode!=='shaded') {
        const complete = await edges.prepare(meshes.map(m=>m.geometry),()=>new EdgeWorker(),drawingMode(mode))
        if (!complete || generation!==request) return false
      }
      display = mode
      meshes.forEach(updateLine)
      updateBatches()
      draw()
      return true
    },
    center(id) {
      const mesh = meshes.find(m => m.name === id)
      if (!mesh) throw Error('Unknown occurrence')
      return meshCenter(mesh).toArray()
    },
    lightCloseup(center,radius) { studio?.dispose(); studio=closeup(renderer,scene,key,meshes,center,radius); draw() },
    presentClip(frame) { applyClipFrame(meshes,frame,!!context); draw() },
    motion(poses, project, witness) {
      rest()
      if(poses.length)applyPoses(poses,byId??=new Map(meshes.map(m=>[m.name,m])),moving)
      if (witness && project) {
        const ends = { pivot: new T.Vector3(...witness[0]), tip: new T.Vector3(...witness[1]) }
        projectMotion = () => project([{ ...projectGuide(ends, camera), witness:true }])
        // A finished check changes only the overlay. Don't wait for a slow GPU frame.
        projectMotion()
      } else if (project) {
        projectMotion = () => project([...moving.values()].flatMap(g => g ? [projectGuide(g, camera)] : []))
      }
      updateBatches()
      draw()
    },
    backend: context ? 'WebGL' : 'CPU',
    measure(next, keepFirst = false) {
      if (pulse.active) {
        pulse.stop()
        draw()
      }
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
      updateBatches()
      draw()
      return offset*1000
    },
    drawStats:()=>({
      ...meter.snapshot(meshes),navigationParts,reducedDraws,
      sharedParts:meshes.filter(m=>m.userData.repeat).length,
      instancedParts:batches?.instances,instanceDraws:batches?.draws,drawCalls,
    }),
    async prepareMesh(parts,signal,progress) {
      const prepared=await stageInSteps(parts,!!context,signal,progress)
      let pending=true
      return {
        commit(start) {
          signal.throwIfAborted()
          if (!pending) throw Error('Mesh preparation already consumed')
          pending=false
          install(prepared,parts,undefined,start)
        },
        dispose() {
          if (!pending) return
          pending=false
          prepared.batches?.dispose()
          prepared.materials.dispose()
          prepared.next.forEach(release)
        },
      }
    },
    load(parts,model,startedAtMs=performance.now()) {
      install(stage(parts,!!context,!!context),parts,model,startedAtMs)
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
      studio?.sync()
      updateBatches()
      draw()
    },
    fit,
    zoom(factor) {
      if (!Number.isFinite(factor) || factor <= 0) return
      camera.zoom = T.MathUtils.clamp(camera.zoom * factor, 0.01, 500)
      camera.updateProjectionMatrix()
      navigate()
    },
    projectDimensions(points,report) {
      projectDimensions=undefined
      if (!points.length || !report) return
      const point=new T.Vector3()
      projectDimensions=()=>report(points.map(xyz=>{
        point.fromArray(xyz).project(camera)
        return {x:(1+point.x)/2,y:(1-point.y)/2}
      }))
      draw()
    },
    reviewCamera() {
      return {eyeM:camera.position.toArray(),targetM:controls.target.toArray(),halfSpanM:span,zoom:camera.zoom}
    },
    restoreCamera(saved) {
      validateCamera(saved)
      pulse.stop()
      camera.position.fromArray(saved.eyeM)
      controls.target.fromArray(saved.targetM)
      const radius=camera.position.distanceTo(controls.target)/6
      camera.near=.001*radius
      camera.far=20*radius
      camera.zoom=saved.zoom
      span=saved.halfSpanM
      controls.update()
      camera.updateMatrixWorld()
      resize()
    },
    gapWitness(ends,report) {
      projectGap=undefined
      if (!ends || !report) return
      const points=ends.map(p=>({part:'',position:new T.Vector3(...p)}))
      projectGap=()=>report(reading(points,camera))
      projectGap()
    },
    size(id) {
      return modelBounds(meshes,id).getSize(new T.Vector3()).multiplyScalar(1000).toArray()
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
