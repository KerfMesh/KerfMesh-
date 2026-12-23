import { cadFeatureReading, cadPairReading } from './cad-reading'
import { Vector3, type Camera, type Intersection, type Mesh } from 'three'
import type { Reading } from './contracts'
import type { BRepSession, FaceRef } from './kernel'

type Target = { ref: FaceRef; label: string; position: Vector3 }

/** Project kernel witnesses independently of the mesh measurement tool. */
export class CadInspection {
  private picks: Target[] = []
  private request?: AbortController
  private status: Partial<Reading> = {}
  active = false
  model?: BRepSession

  constructor(private camera: Camera, private report?: (value: Reading) => void) {}

  reset() {
    this.request?.abort()
    this.request = undefined
    this.status = {}
    this.picks = []
    if (this.active) this.report?.({ markers: [] })
  }

  sync(hidden: ReadonlySet<string>) {
    if (this.picks.some(p => hidden.has(p.ref.partId))) this.reset()
  }

  project() {
    if (!this.active || !this.picks.length) return
    const markers = this.picks.map(({ position }) => {
      const point = position.clone().project(this.camera)
      return { x: (1 + point.x)/2, y: (1 - point.y)/2 }
    })
    this.report?.({ ...this.status, markers, cadFaces: this.picks.map(p => p.ref), labels: this.picks.map(p => p.label) })
  }

  hit(hit: Intersection<Mesh>) {
    const ref = this.model?.face(hit.object.name, hit.faceIndex ?? -1)
    if (!ref) return
    if (this.picks.length === 2) this.reset()
    this.request?.abort()
    const first = this.picks[0]?.ref
    if (first && first.partId === ref.partId && first.faceId === ref.faceId) {
      this.status = { error: 'Pick a different CAD face' }
    } else {
      const part = this.model?.parts.find(item => item.id === ref.partId)
      const label = part ? part.name + ' · ' + ref.faceId : ref.faceId
      this.picks.push({ ref, label, position: hit.point.clone() })
      if (first) void this.calculate(first, ref)
      else if (part && this.model) {
        const job = this.request = new AbortController()
        const anchor = hit.point.toArray()
        void cadFeatureReading(this.model,ref,anchor,job.signal).then(reading=>{
          if (job.signal.aborted) return
          this.status = reading
          this.project()
        }).catch(()=>{
          // Adapters without properties still support the two-face minimum.
          if (!job.signal.aborted) {
            this.status = {reference:'Face properties unavailable'}
            this.project()
          }
        })
      }
    }
    this.project()
  }

  private async calculate(a: FaceRef, b: FaceRef) {
    if (!this.model) return
    const job = this.request = new AbortController()
    this.status = { calculating: true }
    try {
      const reading=await cadPairReading(this.model,a,b,job.signal)
      if (job.signal.aborted) return
      this.picks.forEach((pick,i)=>{
        if (reading.witnesses) pick.position.fromArray(reading.witnesses[i].pointM)
      })
      this.status=reading
    } catch (error) {
      if (job.signal.aborted) return
      this.status = { error: error instanceof Error ? error.message : 'CAD query failed' }
    }
    this.project()
  }
}
