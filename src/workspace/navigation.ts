import type { Theme } from './theme.svelte'
import type { ApplicationManifest } from '../platform'

/** Browser shell services scoped to a single mounted application. */
export interface Navigation {
  studio?:import('../sdk/studio').Studio
  readonly id: string
  readonly apps: readonly ApplicationManifest[]
  readonly active: boolean
  readonly theme: Theme
  /** Request focus for a registered app. */
  show(id: string): void
}
