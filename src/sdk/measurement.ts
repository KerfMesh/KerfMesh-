import { Vector3, type Camera, type Intersection, type Mesh, type Plane } from 'three'
import GeometryWorker from './geometry/worker?worker&inline'
import type { Pick, Result } from './geometry/features'
import { anchorAt, reading, type Anchor, type Reading, type Snap } from './inspection'

type Selection = Anchor & { input: Pick; label: string }
type Reply = Result | { outline: [number,number,number][] }

/** Own the active pair and cancel stale feature calculations when selection changes. */
export class Measurement {
  mode: Snap | null = null
  private picks: Selection[] = []
  private worker?: Worker
  private lines: Vector3[] = []
  private status: Partial<Reading> = {}

  constructor(private readonly camera: Camera, private readonly report?: (value: Reading) => void) {}

  /** Stop the previous request and discard the pair. */
  reset(): void {
    this.stop()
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
  sync(hidden: Set<string>, lift: number): void {
    if (this.picks.some(p => hidden.has(p.part) || lift !== 0)) this.reset()
  }

  /** Reproject overlays without recomputing geometry. */
  project(): void {
    if (!this.picks.length || !this.report) return
    const { markers, mm } = reading(this.picks,this.camera)
    const outline = this.lines.map((v,i) => {
      const p = v.clone().project(this.camera)
      return (i % 2 ? 'L' : 'M') + (1 + p.x)*500 + ' ' + (1 - p.y)*500
    }).join(' ')
    this.report({ ...this.status, markers, outline, labels: this.picks.map(p => p.label),
      mm: this.status.calculating || this.status.error ? undefined : mm })
  }

  /** Accept a visible triangle hit on assembled geometry. */
  hit(hit: Intersection<Mesh>, plane?: Plane): void {
    if (!this.mode) return
    const anchor = anchorAt(hit, this.mode === 'vertex' ? 'vertex' : 'surface', plane)
    if (anchor) this.add(hit.object, anchor.position, hit.faceIndex ?? 0, plane)
  }

  /** Allow an entire visible part to be selected in the tree. */
  part(mesh: Mesh, plane?: Plane): void {
    if (this.mode !== 'part' || !mesh.visible) return
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    const center = mesh.geometry.boundingBox!.getCenter(new Vector3())
    this.add(mesh,center,0,plane)
  }

  private add(mesh: Mesh, position: Vector3, index: number, plane?: Plane): void {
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
    if (kind !== 'vertex' && kind !== 'surface') input.positions = mesh.userData.positions
    const label = kind + ' · ' + mesh.userData.name
    this.picks.push({ position, part: mesh.name, input, label })
    const [a,b] = this.picks
    this.status = {}
    if (b && (a.input.positions || b.input.positions)) this.run(plane)
    else if (!b && (kind === 'face' || kind === 'edge')) this.run(plane)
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
    else if ('outline' in reply) this.lines = reply.outline.map(v => new Vector3(...v))
    else {
      reply.ends.forEach((end,i) => this.picks[i].position.fromArray(end))
      this.lines = reply.lines.map(v => new Vector3(...v))
      this.status.angle = reply.angle
    }
    this.project()
  }
}
