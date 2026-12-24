export interface Point { x: number; y: number }
export interface View extends Point { scale: number }
export function viewport(view:View):import('../sdk/sheet').SheetViewport{
  return {...view,version:1,projection:'plan'}
}
export const home: View = { x: 0, y: 0, scale: 1 }

/** Zoom around a cursor expressed in pixels relative to the viewport centre. */
export function zoom(view: View, factor: number, focus: Point = home): View {
  const scale = Math.min(6, Math.max(1, view.scale * factor))
  if (scale === 1) return home
  const ratio = scale / view.scale
  return {
    x: focus.x + (view.x - focus.x) * ratio,
    y: focus.y + (view.y - focus.y) * ratio,
    scale,
  }
}
