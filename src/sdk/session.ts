import { Assembly, type Action, type Part, type VisibilityStep } from './document'

export interface MeshDocument {
  readonly name: string
  readonly sample: boolean
  readonly parts: Part[]
  readonly initialHidden?: ReadonlySet<string>
}

export interface DocumentSnapshot extends MeshDocument {
  readonly generation: number
  readonly revision: number
  readonly position: number
  readonly steps: readonly VisibilityStep[]
  readonly hidden: ReadonlySet<string>
}

export type DocumentEdit =
  | { type: 'part'; action: Action; id: string }
  | { type: 'visibility'; hidden: ReadonlySet<string> }
  | { type: 'restore'; key: number }
  | { type: 'undo' | 'redo' }

export type DocumentEvent = { type: DocumentEdit['type'] | 'replace'; snapshot: DocumentSnapshot }
type Listener = (event: DocumentEvent) => void
type Loader = (signal: AbortSignal) => Promise<MeshDocument>

function checked(document: MeshDocument): Assembly {
  if (!document.parts.length) throw Error('Empty model')
  return new Assembly(document.parts, document.initialHidden)
}

/** Own the mesh document, its history and the current replacement job. */
export class DocumentSession {
  private assembly: Assembly
  private generation = 1
  private revision = 0
  private readonly listeners = new Set<Listener>()
  private pending?: AbortController
  private closed = false
  private notifying = false
  private state: DocumentSnapshot

  constructor(private model: MeshDocument) {
    this.assembly = checked(model)
    this.state = this.snapshot()
  }

  /** A version token scoped to this session. Mesh buffers are borrowed read-only. */
  get current(): DocumentSnapshot { return this.state }
  /** True while an import owns the active job slot. */
  get loading(): boolean { return !!this.pending }

  /** Subscribe to committed changes and return a cleanup function. */
  subscribe(listener: Listener): () => void {
    if (this.closed) throw Error('Document closed')
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /** Apply a command only to the version used to create it. */
  edit(base: DocumentSnapshot, edit: DocumentEdit): boolean {
    if (this.closed || this.notifying || base !== this.state) return false
    if (!this.apply(edit)) return false
    this.revision++
    this.publish(edit.type)
    return true
  }

  /** Synchronous, already generated geometry must never preempt an import. */
  replaceReady(model:MeshDocument,prepare:()=>void){
    if(this.closed||this.notifying||this.pending)throw Error('Document unavailable')
    const assembly=checked(model)
    prepare()
    this.model=model
    this.assembly=assembly
    this.generation++
    this.revision=0
    this.publish('replace')
  }

  /** Read and prepare a candidate. Only the newest valid job may publish. */
  async replace(load: Loader, prepare: (parts: Part[]) => void): Promise<boolean> {
    if (this.closed || this.notifying) return false
    const previous = this.pending
    const job = new AbortController()
    this.pending = job
    previous?.abort()
    try {
      if (job.signal.aborted) return false
      const candidate = await load(job.signal)
      if (job.signal.aborted) return false
      const assembly = checked(candidate)
      prepare(candidate.parts)
      if (job.signal.aborted) return false
      this.pending = undefined
      this.model = candidate
      this.assembly = assembly
      this.generation++
      this.revision = 0
      this.publish('replace')
      return true
    } catch (error) {
      if (job.signal.aborted) return false
      throw error
    } finally {
      if (this.pending === job) this.pending = undefined
    }
  }

  /** Cancel the active replacement even if its loader ignores the signal. */
  cancel(): void {
    const job = this.pending
    this.pending = undefined
    job?.abort()
  }

  /** End the session and release all subscriptions. */
  dispose(): void {
    this.closed = true
    this.listeners.clear()
    this.cancel()
  }

  private apply(edit: DocumentEdit): boolean {
    switch (edit.type) {
      case 'part': return this.assembly.apply(edit.action, edit.id)
      case 'visibility': return this.assembly.setHidden(edit.hidden)
      case 'restore': return this.assembly.restore(edit.key)
      case 'undo': return this.assembly.undo()
      case 'redo': return this.assembly.redo()
    }
  }

  private snapshot(): DocumentSnapshot {
    const { hidden, steps, position } = this.assembly
    return Object.freeze({ ...this.model, generation: this.generation, revision: this.revision,
      hidden, position, steps: Object.freeze(steps.map(step => Object.freeze(step))) })
  }

  private publish(type: DocumentEvent['type']): void {
    this.notifying = true
    try {
      this.state = this.snapshot()
      this.cancel()
      for (const listener of this.listeners) {
        try { listener({ type, snapshot: this.state }) }
        catch (error) { console.error('Document observer failed', error) }
      }
    } finally {
      this.notifying = false
    }
  }
}
