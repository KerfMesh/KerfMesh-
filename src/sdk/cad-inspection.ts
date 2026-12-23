import { cadMeasures } from './feature-dimensions'
import { compareSurfaces } from './analytic'
import { Vector3, type Camera, type Intersection, type Mesh } from 'three'
import type { Reading, AngleReference } from './contracts'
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
        void this.model.properties(part,ref,job.signal).then(properties=>{
          if (job.signal.aborted) return
          this.status = {
            features:[{anchor,cadFace:ref,surface:properties.surface,area:properties.faceAreaM2}],
            single:{part:ref.partId,kernel:properties.kernel,choices:cadMeasures(anchor,properties)}
          }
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
      const answer = await this.model.minimum(a, b, job.signal)
      if (job.signal.aborted) return
      if (answer.status === 'unavailable') this.status = { unavailable: answer.reason }
      else {
        this.picks.forEach((pick,i) => pick.position.fromArray(answer.witnesses[i]))
        const [start, end] = this.picks
        const comparison = answer.surfaces && compareSurfaces(...answer.surfaces)
        const [u,v]=answer.surfaces??[]
        let angleReference:AngleReference|undefined
        if (u && v && u.kind!=='sphere' && v.kind!=='sphere') {
          const mixed=u.kind!==v.kind
          angleReference={kind:mixed?'axis-plane':u.kind==='plane'?'planes':'axes',
            directions:mixed && u.kind==='plane' ? [v.direction,u.direction] : [u.direction,v.direction]}
        }
        this.status = {
          comparison,angleReference,
          witnesses:[{part:a.partId,pointM:answer.witnesses[0]},{part:b.partId,pointM:answer.witnesses[1]}],
          provenance: answer.provenance, reference: 'Minimum distance', mm: answer.metres * 1000,
          features: answer.witnesses.map((anchor, i) => ({ anchor, cadFace: this.picks[i].ref,
            surface: answer.surfaces?.[i] })),
          deltaMM: end.position.clone().sub(start.position).multiplyScalar(1000).toArray(),
        }
      }
    } catch (error) {
      if (job.signal.aborted) return
      this.status = { error: error instanceof Error ? error.message : 'CAD query failed' }
    }
    this.project()
  }
}
