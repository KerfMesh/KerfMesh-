import { Vector3, type Camera, type Intersection, type Mesh, type Plane } from 'three'
import GeometryWorker from './geometry/worker?worker&inline'
import { dimensionTriangle, type DimensionTriangle } from './geometry/dimension'
import { analyze, type Projection } from './geometry/projection'
import type { linkedPreview } from './geometry/feature-link'
import type { Pick, Result } from './geometry/features'
import { anchorAt, reading, type Anchor, type Metric, type Reading, type Snap } from './inspection'

type Selection = Anchor & { source?:Float32Array; input: Pick; label: string }
type Reply = Result | Awaited<ReturnType<typeof linkedPreview>>
type Pair = Exclude<Result,{error: string}>

/** Own the active pair and cancel stale feature calculations when selection changes. */
export class Measurement {
  mode: Snap | null = null
  private picks: Selection[] = []
  private worker?: Worker
  private lines: Vector3[] = []
  private pair?: Pair
  private triangle?: DimensionTriangle
  private status: Partial<Reading> = {}

  constructor(private readonly camera: Camera, private readonly report?: (value: Reading) => void) {}

  /** Stop the previous request and discard the pair. */
  reset(): void {
    this.stop()
    this.pair = undefined
    this.triangle = undefined
    this.picks = []
    this.lines = []
    this.status = {}
    this.report?.({ markers: [] })
  }

  /** Keep a first pick when choosing a different kind for the second. */
  choose(mode: Snap | null, keep: boolean): void {
    if (!keep || !mode || this.picks.length !== 1) this.reset()
    this.mode = mode
  }

  /** Clear when a measured part disappears or moves. */
  sync(hidden: ReadonlySet<string>, lift: number): void {
    if (this.picks.some(p => hidden.has(p.part) || lift !== 0)) this.reset()
  }

  /** Use stored geometry so toggling the reference never moves the original picks. */
  select(method: Metric): void {
    if (!this.pair) return
    const { analysis, ends, angle } = this.pair
    const choice: Projection | undefined = method === 'minimum'
      ? { name: 'Minimum distance', ends } : analysis[method]
    if (!choice) return
    this.triangle = method === 'minimum' ? undefined : dimensionTriangle(analysis,method)
    this.status = { angle, pairLinks:this.pair.pairLinks, angleReference:this.pair.angleReference, method, features: analysis.features, common: !!analysis.common,
      reference: choice.name, extended: choice.extended, unavailable: choice.explanation }
    this.picks.forEach((p,i) => p.position.fromArray(choice.ends?.[i] ?? analysis.features[i].anchor))
    if (choice.ends) {
      const [a,b] = this.picks
      this.status.deltaMM = b.position.clone().sub(a.position).multiplyScalar(1000).toArray()
    }
    this.project()
  }

  /** Reproject overlays without recomputing geometry. */
  project(): void {
    if (!this.picks.length || !this.report) return
    const { markers, mm, provenance } = reading(this.picks,this.camera)
    const outline = this.lines.map((v,i) => {
      const p = v.clone().project(this.camera)
      return (i % 2 ? 'L' : 'M') + (1 + p.x)*500 + ' ' + (1 - p.y)*500
    }).join(' ')
    const project = (xyz: [number,number,number]) => {
      const p = new Vector3(...xyz).project(this.camera)
      return { x: (1+p.x)/2, y: (1-p.y)/2 }
    }
    const triangle = this.triangle && { ...this.triangle, screen: project(this.triangle.base) }
    const guides = triangle && this.pair?.analysis.features.map((f,i) =>
      i === triangle.foot ? triangle.screen : project(f.anchor))
    this.report({ ...this.status, provenance, markers,
      witnesses:this.pair && !this.status.unavailable ? [
        {part:this.picks[0].part,pointM:this.picks[0].position.toArray()},
        {part:this.picks[1].part,pointM:this.picks[1].position.toArray()},
      ] : undefined, outline, guides, triangle, labels: this.picks.map(p => p.label),
      mm: this.pair && !this.status.unavailable ? mm : undefined })
  }

  /** Accept a visible triangle hit on assembled geometry. */
  hit(hit: Intersection<Mesh>, plane?: Plane): void {
    if (!this.mode) return
    const anchor = anchorAt(hit, this.mode === 'vertex' ? 'vertex' : 'surface', plane)
    if (!anchor) return
    const { face, object } = hit
    const tri = face && (this.mode === 'surface' || this.mode === 'vertex')
      ? [face.a,face.b,face.c].map(i => new Vector3()
          .fromBufferAttribute(object.geometry.getAttribute('position'),i).applyMatrix4(object.matrixWorld))
      : undefined
    this.add(object,anchor.position,hit.faceIndex ?? 0,plane,tri)
  }

  /** Allow an entire visible part to be selected in the tree. */
  part(mesh: Mesh, plane?: Plane): void {
    if (this.mode !== 'part' || !mesh.visible) return
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    const center = mesh.geometry.boundingBox!.getCenter(new Vector3())
    this.add(mesh,center,-1,plane)
  }

  private add(mesh: Mesh, position: Vector3, index: number, plane?: Plane, tri?: Vector3[]): void {
    const kind = this.mode
    if (!kind) return
    if (this.picks.length === 2 || this.status.error) this.reset()
    if (kind === 'part' && this.picks[0]?.input.kind === 'part' && this.picks[0].part === mesh.name) {
      this.status = { error: 'Choose a different part' }
      this.project()
      this.status = {}
      return
    }
    this.stop()
    const input: Pick = { kind, point: position.toArray(), index }
    if (tri) {
      input.triangle = tri.map(v => v.toArray())
      input.normal = new Vector3().subVectors(tri[1],tri[0])
        .cross(tri[2].clone().sub(tri[0])).normalize().toArray()
    }
    const positions:Float32Array|undefined=mesh.userData.positions
    if (kind !== 'vertex' && kind !== 'surface') input.positions = positions
    const source=!plane && positions && positions.length<=900_000 ? positions : undefined
    const label = kind + ' · ' + mesh.userData.name
    this.picks.push({ position, part: mesh.name, input, label, source })
    const [a,b] = this.picks
    this.status = {}
    if (b && !plane && a.source && b.source) {
      a.input.positions=a.source
      b.input.positions=b.source
    }
    if (b && !a.input.positions && !b.input.positions) {
      const analysis = analyze(a.input,b.input,{pieces:[[a.position]]},{pieces:[[b.position]]},plane)
      return this.finish({ ends:[a.input.point,b.input.point], analysis, lines:[] })
    }
    if (b || input.positions) this.run(plane)
    this.project()
  }

  private stop(): void {
    this.worker?.terminate()
    this.worker = undefined
  }

  private run(plane?: Plane): void {
    const [a,b] = this.picks
    const cut = plane && { normal: plane.normal.toArray(), constant: plane.constant }
    this.status = { calculating: !!b }
    try {
      const worker = this.worker = new GeometryWorker()
      worker.onmessage = ({data}: MessageEvent<Reply>) => {
        if (worker === this.worker) this.finish(data)
      }
      worker.onerror = () => {
        if (worker === this.worker) this.finish({error: 'Geometry worker failed'})
      }
      worker.postMessage(b ? { a: a.input, b: b.input, cut } : { a: a.input, cut })
    } catch {
      this.finish({error: 'Geometry worker unavailable'})
    }
  }

  private finish(reply: Reply): void {
    this.stop()
    this.status = {}
    if ('error' in reply) this.status = {error: reply.error}
    else if ('outline' in reply) {
      this.lines = reply.outline.map(v => new Vector3(...v))
      this.status.features = [reply.info]
      const pick = this.picks[0]
      const choices = reply.choices
      if (choices.length) this.status.single = { part:pick.part, choices, link:reply.link }
      this.picks[0].position.fromArray(reply.info.anchor)
    } else {
      this.pair = reply
      this.lines = reply.lines.map(v => new Vector3(...v))
      return this.select('minimum')
    }
    this.project()
  }
}
