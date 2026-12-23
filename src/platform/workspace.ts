import { ApplicationHost, type ApplicationRegistry } from './index'

/** Retain one isolated host per visited app. The shell controls surface visibility. */
export class ApplicationWorkspace<T> {
  private readonly hosts = new Map<string, ApplicationHost<T>>()
  private current?: string
  private busy = false

  constructor(private readonly registry: ApplicationRegistry<T>,
    private readonly target: (id: string) => T) {}

  /** ID for the foreground surface. Unchanged until mounting succeeds. */
  get activeId(): string | undefined {
    return this.current
  }

  /** Bring a retained instance forward or create it on first use. */
  async show(id: string): Promise<void> {
    if (this.busy) throw new Error('Workspace transition in progress')
    this.registry.resolve(id)
    this.busy = true
    try {
      if (!this.hosts.has(id)) {
        const host = new ApplicationHost(this.registry, this.target(id))
        await host.activate(id)
        this.hosts.set(id, host)
      }
      this.current = id
    } finally {
      this.busy = false
    }
  }

  async release(id:string) {
    if(this.busy) throw Error('Workspace transition in progress')
    this.busy=true
    try {
      await this.hosts.get(id)?.close()
      this.hosts.delete(id)
      if(this.current===id)this.current=undefined
    } finally {this.busy=false}
  }

  /** Release every instance, keeping only failed cleanups available for retry. */
  async close(): Promise<void> {
    if (this.busy) throw new Error('Workspace transition in progress')
    this.busy = true
    const errors: unknown[] = []
    try {
      for (const [id, host] of this.hosts) {
        try {
          await host.close()
          this.hosts.delete(id)
          if (this.current === id) this.current = undefined
        } catch (error) {
          errors.push(error)
        }
      }
      if (errors.length) throw new AggregateError(errors, 'Workspace cleanup failed')
    } finally {
      this.busy = false
    }
  }
}
