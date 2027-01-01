import type { Companion } from '../lib/interchange/companions'
export type Part = {
  groups?: Group[]
  id: string
  name: string
  positions: Float32Array
  /** Optional source playback metadata, attached only to the first part. */
  animation?: import('./clip-data').ClipData
  /** Import-only hint. The base is a sibling's world stream in this document. */
  repeat?: { base: Float32Array; offset: [number,number,number] }
  /** Reduced base triangles for temporary CPU navigation only. */
  navigation?:Float32Array
  normals?: Float32Array
  uv?: Float32Array
  surfaceUV?: Float32Array
  appearance?: import('./texture').Appearance
  shade: number
  finish?: 'turned'
  lift: number
}
export type Importer = (bytes: ArrayBuffer, name: string, scale: number, companions?: readonly Companion[], progress?:import('./import-progress').MeshReadOptions['progress']) => Promise<Part[]>
export type Action = 'hide' | 'isolate' | 'show'
export interface VisibilityStep {
  readonly key: number
  readonly label: string
  readonly visible: number
}

interface Frame extends VisibilityStep { hidden: Set<string> }

/** Visibility snapshots share a single set of mesh buffers. */
export class Assembly {
  private frames: Frame[]
  private cursor = 0
  private next = 1
  private readonly names = new Map<string, string>()

  constructor(readonly parts: Part[], initialHidden: ReadonlySet<string> = new Set()) {
    for (const part of parts) {
      if (!part.id || this.names.has(part.id)) throw Error('Invalid or duplicate part ID')
      this.names.set(part.id, part.name)
    }
    for (const id of initialHidden) if (!this.names.has(id)) throw Error('Unknown part: ' + id)
    this.frames = [{ key: 0, label: initialHidden.size ? 'Saved visibility' : 'All parts visible',
      visible: parts.length - initialHidden.size, hidden: new Set(initialHidden) }]
  }

  /** A detached set for the current view. */
  get hidden(): Set<string> { return new Set(this.frames[this.cursor].hidden) }
  /** Earlier visibility sets, oldest first. */
  get past(): Set<string>[] { return this.frames.slice(0, this.cursor).map(f => new Set(f.hidden)) }
  /** Redo stack with the next state last. */
  get future(): Set<string>[] { return this.frames.slice(this.cursor + 1).reverse().map(f => new Set(f.hidden)) }
  /** Current position in the retained sequence. */
  get position(): number { return this.cursor }
  /** Labels and counts for the UI, without internal sets. */
  get steps(): readonly VisibilityStep[] {
    return this.frames.map(({ key, label, visible }) => ({ key, label, visible }))
  }

  /** Record one single-part or show-all command. */
  apply(action: Action, id: string): boolean {
    if (action === 'show') return this.record(new Set(), 'Show all')
    if (!this.names.has(id)) return false
    const name = this.names.get(id)
    if (action === 'hide') return this.record(this.hidden.add(id), 'Hide · ' + name)
    if (action !== 'isolate') return false
    const hidden = new Set(this.names.keys())
    hidden.delete(id)
    return this.record(hidden, 'Isolate · ' + name)
  }

  /** Validate and commit a complete hidden-ID set as one undoable operation. */
  setHidden(ids: ReadonlySet<string>): boolean {
    for (const id of ids) if (!this.names.has(id)) throw Error('Unknown part: ' + id)
    const previous = this.frames[this.cursor].hidden
    let changed = 0
    for (const id of this.names.keys()) if (ids.has(id) !== previous.has(id)) changed++
    return this.record(new Set(ids), 'Visibility · ' + changed + (changed === 1 ? ' part' : ' parts'))
  }

  /** Jump without discarding later entries. */
  restore(key: number): boolean {
    const index = this.frames.findIndex(frame => frame.key === key)
    if (index < 0 || index === this.cursor) return false
    this.cursor = index
    return true
  }

  /** Restore the previous visibility state. */
  undo(): boolean {
    if (!this.cursor) return false
    this.cursor--
    return true
  }

  /** Reapply a reverted change. */
  redo(): boolean {
    if (this.cursor + 1 === this.frames.length) return false
    this.cursor++
    return true
  }

  private record(hidden: Set<string>, label: string): boolean {
    const current = this.frames[this.cursor].hidden
    if (current.size === hidden.size && [...hidden].every(id => current.has(id))) return false
    this.frames = this.frames.slice(Math.max(0, this.cursor - 49), this.cursor + 1)
    this.cursor = this.frames.length
    this.frames.push({ key: this.next++, label, visible: this.parts.length - hidden.size, hidden })
    return true
  }
}

export type Group = { id: string; name: string }
export type TreeRow = { depth: number } & (
  { group: Group; expanded: boolean } | { part: Part }
)

/** Flatten matching branches for display. Search reveals matches without changing folded groups. */
export function structure(parts: Part[], query: string, folded: Set<string>) {
  const term = query.trim().toLowerCase()
  const rows: TreeRow[] = []
  const seen = new Set<string>()
  let count = 0
  for (const part of parts) {
    const path = part.groups ?? []
    if (term && ![part, ...path].some(node => node.name.toLowerCase().includes(term))) continue
    count++
    for (const [depth, group] of path.entries()) {
      const expanded = !!term || !folded.has(group.id)
      if (!seen.has(group.id)) {
        seen.add(group.id)
        rows.push({ group, depth, expanded })
      }
      if (!expanded) break
    }
    if (term || !path.some(group => folded.has(group.id))) rows.push({ part, depth: path.length })
  }
  return { rows, count }
}
