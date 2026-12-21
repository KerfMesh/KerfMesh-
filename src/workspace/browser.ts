import { Theme } from './theme.svelte'
import type { ApplicationRegistry } from '../platform'
import { ApplicationWorkspace } from '../platform/workspace'
import type { Navigation } from './navigation'

export interface BrowserTarget { target: HTMLElement; navigation: Navigation }

/** Attach registered apps to separate, lazily populated browser surfaces. */
export function startWorkspace(root: HTMLElement, registry: ApplicationRegistry<BrowserTarget>) {
  const apps = Object.freeze(registry.list())
  const theme = new Theme()
  const panels = new Map<string, HTMLElement>()
  const alert = document.createElement('div')
  alert.setAttribute('role', 'alert')
  alert.className = 'launch-error'
  alert.hidden = true
  root.append(alert)
  for (const app of apps) {
    const panel = document.createElement('div')
    panel.hidden = true
    panels.set(app.id, panel)
    root.append(panel)
  }
  const workspace = new ApplicationWorkspace(registry, id => ({ target: panels.get(id)!, navigation: navigation(id) }))
  let switching = false

  async function show(id: string) {
    if (switching || workspace.activeId === id) return
    switching = true
    const first = !workspace.activeId
    try {
      await workspace.show(id)
      alert.hidden = true
      for (const [key, panel] of panels) panel.hidden = key !== id
      document.title = 'KerfMesh · ' + registry.resolve(id).name
      if (!first) panels.get(id)?.querySelector<HTMLElement>('[data-app][aria-pressed=true]')?.focus()
    } catch (error) {
      console.error('Application launch failed', error)
      alert.textContent = first ? 'Cannot start KerfMesh. Reload to retry.' : 'Could not open application. Try again.'
      alert.hidden = false
    } finally {
      switching = false
    }
  }

  function navigation(id: string): Navigation {
    return { id, apps, theme, show, get active() { return workspace.activeId === id } }
  }

  return {
    show,
    async dispose() {
      await workspace.close()
      for (const panel of panels.values()) panel.remove()
      alert.remove()
    },
  }
}
