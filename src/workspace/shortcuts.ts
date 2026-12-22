import type { Shortcut } from '../platform/commands'

/** Resolve reserved chords, leaving text entry, composition and AltGr to the browser. */
export function shortcut(event: KeyboardEvent): Shortcut | 'palette' | undefined {
  if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey) return
  const target = event.target
  if (target instanceof HTMLElement &&
    (target.isContentEditable || target.closest('input, select, textarea, dialog, [role="textbox"]'))) return
  const key = event.key.toUpperCase()
  if (event.metaKey || event.ctrlKey) {
    if (key === 'S' && !event.shiftKey) return 'Mod+S'
    if (key === 'K' && !event.shiftKey) return 'palette'
    if (key === 'Z') return event.shiftKey ? 'Mod+Shift+Z' : 'Mod+Z'
    return
  }
  if (event.shiftKey && /^[A-Z]$/.test(key)) return `Shift+${key}`
}
