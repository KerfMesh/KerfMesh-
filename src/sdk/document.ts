export type Part = {
  id: string
  name: string
  positions: Float32Array
  normals?: Float32Array
  shade: number
  lift: number
}
export type Importer = (bytes: ArrayBuffer, name: string, scale: number) => Promise<Part[]>
export type Action = 'hide' | 'isolate' | 'show'
/** Immutable visibility snapshots with bounded undo history. */
export class Assembly {
  hidden = new Set<string>()
  past: Set<string>[] = []
  future: Set<string>[] = []
  constructor(readonly parts: Part[]) {}
  /** Apply visibility to the selected ID. */
  apply(action: Action, id: string) {
    if (action !== 'show' && !this.parts.some((p) => p.id === id)) return
    this.past = [...this.past.slice(-49), this.hidden]
    this.future = []
    if (action === 'hide') this.hidden = new Set([...this.hidden, id])
    if (action === 'show') this.hidden = new Set()
    if (action === 'isolate') this.hidden = new Set(this.parts.map((p) => p.id).filter((x) => x !== id))
  }
  /** Restore the previous visibility snapshot. */
  undo() {
    if (this.past.length) {
      this.future.push(this.hidden)
      this.hidden = this.past.pop()!
    }
  }
  /** Reapply a reverted change. */
  redo() {
    if (this.future.length) {
      this.past.push(this.hidden)
      this.hidden = this.future.pop()!
    }
  }
}
