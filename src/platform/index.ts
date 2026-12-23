/** An application's viewport requirements, independent of its UI technology. */
export type ApplicationMode = '2d' | '3d' | 'hybrid'

export interface ApplicationManifest {
  readonly id: string
  readonly name: string
  readonly mode: ApplicationMode
}

export type ApplicationCleanup = () => void | Promise<void>

export interface ApplicationRegistration<T> extends ApplicationManifest {
  /** Mount into a host-owned target; return an idempotent cleanup on success. */
  readonly mount: (target: T) => ApplicationCleanup | Promise<ApplicationCleanup>
}

/** Registry for trusted application factories; registration never starts an app. */
export class ApplicationRegistry<T> {
  private readonly entries = new Map<string, ApplicationRegistration<T>>()

  /** Register one unique, namespaced application identifier. */
  register(entry: ApplicationRegistration<T>): void {
    if (!/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/.test(entry.id)) {
      throw new Error('Application ID must be namespaced')
    }
    if (!entry.name.trim() || !['2d', '3d', 'hybrid'].includes(entry.mode)) {
      throw new Error('Invalid application manifest')
    }
    if (this.entries.has(entry.id)) throw new Error('Duplicate application: ' + entry.id)
    this.entries.set(entry.id, Object.freeze({ ...entry }))
  }

  unregister(id:string) { this.entries.delete(id) }

  /** Return metadata snapshots without exposing factories. */
  list(): readonly ApplicationManifest[] {
    return [...this.entries.values()].map(({ id, name, mode }) =>
      Object.freeze({ id, name, mode }))
  }

  /** Resolve a registered application, or reject without changing host state. */
  resolve(id: string): ApplicationRegistration<T> {
    const entry = this.entries.get(id)
    if (!entry) throw new Error('Unknown application: ' + id)
    return entry
  }
}

/** Single active application per host; independent hosts may run concurrently. */
export class ApplicationHost<T> {
  private active?: { id: string; cleanup: ApplicationCleanup }
  private transitioning = false

  constructor(private readonly registry: ApplicationRegistry<T>, private readonly target: T) {}

  /** The currently mounted application, if any. */
  get activeId(): string | undefined {
    return this.active?.id
  }

  /** Activate a registered app after awaiting previous cleanup. */
  async activate(id: string): Promise<void> {
    if (this.transitioning) throw new Error('Application transition in progress')
    const entry = this.registry.resolve(id)
    if (this.active?.id === id) return
    this.transitioning = true
    try {
      await this.release()
      const cleanup = await entry.mount(this.target)
      this.active = { id, cleanup }
    } finally {
      this.transitioning = false
    }
  }

  /** Release the active app. Closing an empty host is a no-op. */
  async close(): Promise<void> {
    if (this.transitioning) throw new Error('Application transition in progress')
    this.transitioning = true
    try {
      await this.release()
    } finally {
      this.transitioning = false
    }
  }

  private async release(): Promise<void> {
    if (!this.active) return
    await this.active.cleanup()
    this.active = undefined
  }
}
