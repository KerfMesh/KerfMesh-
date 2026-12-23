const tools = ['undo', 'redo', 'fit', 'views', 'display', 'measure', 'section', 'properties', 'motion', 'visibility'] as const
export type Tool = typeof tools[number]
export interface Layout {
  side: 'left' | 'right'
  stack: 'top' | 'bottom'
  width?: number
  height?: number
  order: Tool[]
  hidden: Tool[]
  icons: boolean
}

export function defaults(): Layout {
  return { side: 'left', stack: 'bottom', order: [...tools], hidden: ['visibility'], icons: false }
}

export function moveTool(order: Tool[], id: Tool, delta: 1 | -1): Tool[] {
  const from = order.indexOf(id), to = from + delta
  if (from < 0 || !order[to]) return order
  const next = order.slice()
  next[from] = next[to]
  next[to] = id
  return next
}

const key = 'kerfmesh.viewer.layout.v1'

export function loadLayout(): Layout {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data) return defaults()
    const ids = (input: unknown): Tool[] => Array.isArray(input)
      ? [...new Set(input.filter((id): id is Tool => tools.includes(id)))] : []
    const order = ids(data.order)
    const size = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value > 0
      ? value : undefined
    return {
      side: data.side === 'right' ? 'right' : 'left',
      stack: data.stack === 'top' ? 'top' : 'bottom',
      width: size(data.width), height: size(data.height),
      icons: data.icons === true,
      order: [...new Set([...order, ...tools])],
      hidden: Array.isArray(data.hidden) ? ids(data.hidden) : defaults().hidden,
    }
  } catch {
    return defaults()
  }
}

export function saveLayout(layout: Layout): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(layout))
    return true
  } catch {
    return false
  }
}

/** Clamp for this viewport only. Keep the preferred size across rotation. */
export function panelBounds(layout: Layout, stacked: boolean, width: number, height: number) {
  const min = stacked ? 208 : width <= 760 ? 230 : 244
  const max = Math.max(min, Math.min(480, stacked ? height - 225 : width - 335))
  const preferred = stacked ? layout.height ?? height * 0.38
    : layout.width ?? (width <= 760 || height <= 420 ? min : 288)
  return { min, max, value: Math.max(min, Math.min(max, Math.round(preferred))) }
}
