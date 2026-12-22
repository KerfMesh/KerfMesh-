export type Shortcut = `Shift+${string}` | 'Mod+Z' | 'Mod+Shift+Z' | 'Mod+S'
export type CommandEvent<Id extends string> =
  | { readonly id: Id; readonly type: 'started' | 'completed' | 'cancelled' }
  | { readonly id: Id; readonly type: 'failed'; readonly error: unknown }

export interface CommandInfo<Id extends string = string> {
  readonly id: Id
  readonly label: string
  readonly group: string
  readonly shortcut?: Shortcut
  readonly keywords?: string
  readonly tool?: { readonly slot: string; readonly icon?: string; readonly caption?: string }
  /** Return an explanation when this command is unavailable. */
  readonly disabled?: () => string | undefined
  /** True while the contributed tool or panel is active. */
  readonly pressed?: () => boolean
}

export interface Command<Id extends string> extends CommandInfo<Id> {
  /** Check the signal before committing asynchronous results. */
  readonly run: (signal: AbortSignal) => void | Promise<void>
}

type Observer<Id extends string> = (event: CommandEvent<Id>) => void

/** Instance-local actions for bundled applications. IDs are inferred from the definitions. */
export class CommandScope<Id extends string> {
  readonly items: readonly CommandInfo<Id>[]
  private readonly handlers = new Map<Id, Command<Id>>()
  private readonly listeners = new Set<Observer<Id>>()
  private readonly pending = new Map<Id, AbortController>()
  private disposed = false

  constructor(definitions: readonly Command<Id>[], private readonly available = () => true) {
    const shortcuts = new Set<string>()
    this.items = Object.freeze(definitions.map(({ run, ...metadata }) => {
      const { id, label, shortcut } = metadata
      if (!/^[a-z][a-z0-9.-]*$/.test(id) || !label.trim() || typeof run !== 'function')
        throw new Error('Invalid command: ' + id)
      if (this.handlers.has(id)) throw new Error('Duplicate command: ' + id)
      if (shortcut) {
        if (!/^(Shift\+[A-Z]|Mod\+(Shift\+)?Z|Mod\+S)$/.test(shortcut)) throw new Error('Invalid shortcut')
        if (shortcuts.has(shortcut)) throw new Error('Duplicate shortcut: ' + shortcut)
        shortcuts.add(shortcut)
      }
      if (metadata.tool) metadata = { ...metadata, tool: Object.freeze({ ...metadata.tool }) }
      this.handlers.set(id, { ...metadata, run })
      return Object.freeze(metadata)
    }))
  }

  /** Subscribe to this instance only. The returned function unsubscribes. */
  subscribe(listener: Observer<Id>): () => void {
    if (this.disposed) throw new Error('Command scope disposed')
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /** Start an enabled action. Command outcomes are reported via events. */
  execute(id: Id): boolean {
    const command = this.handlers.get(id)
    if (!command || !this.available() || this.pending.has(id) || command.disabled?.()) return false
    const controller = new AbortController()
    this.pending.set(id, controller)
    this.emit({ type: 'started', id })
    if (!controller.signal.aborted) void this.invoke(command, controller)
    return true
  }

  /** Abort one invocation. Late completions cannot release a replacement invocation. */
  cancel(id: Id): void {
    const controller = this.pending.get(id)
    if (!controller) return
    this.pending.delete(id)
    controller.abort()
    this.emit({ type: 'cancelled', id })
  }

  /** Retire the scope and signal every outstanding action. */
  dispose(): void {
    this.disposed = true
    this.handlers.clear()
    for (const id of this.pending.keys()) this.cancel(id)
    this.listeners.clear()
  }

  private async invoke(command: Command<Id>, controller: AbortController): Promise<void> {
    const { id } = command
    try {
      const result = command.run(controller.signal)
      if (result) await result
      if (controller.signal.aborted) return
      this.pending.delete(id)
      this.emit({ type: 'completed', id })
    } catch (error) {
      if (controller.signal.aborted) return
      this.pending.delete(id)
      this.emit({ type: 'failed', id, error })
    }
  }

  private emit(event: CommandEvent<Id>): void {
    for (const listener of [...this.listeners]) {
      try { listener(event) } catch (error) { console.error('Command observer failed', error) }
    }
  }
}
