/** Fixture geometry in metres. The origin is the centre of the main bore. */
export interface Hole {
  readonly id: string
  readonly x: number
  readonly y: number
  readonly diameter: number
}

export const plate = {
  units:'m',id:'plate',items:[] as import('../sdk/sheet').Occurrence[],
  version: 1,
  width: 0.16,
  height: 0.10,
  radius: 0.012,
  holes: [
    { id: 'A', x: -0.06, y: 0.03, diameter: 0.012 },
    { id: 'B', x: 0.06, y: 0.03, diameter: 0.012 },
    { id: 'C', x: 0.06, y: -0.03, diameter: 0.012 },
    { id: 'D', x: -0.06, y: -0.03, diameter: 0.012 },
    { id: 'E', x: 0, y: 0, diameter: 0.048 },
  ],
} satisfies import('../sdk/sheet').Sheet

/** A repeat deselects the start. A third pick starts a new pair. */
export function pick(current: readonly Hole[], next: Hole): Hole[] {
  if (current.length !== 1) return [next]
  return current[0].id === next.id ? [] : [current[0], next]
}

/** Signed displacements from the first centre to the second, in metres. */
export function spacing(a: Hole, b: Hole): { dx: number; dy: number; distance: number } {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return { dx, dy, distance: Math.hypot(dx, dy) }
}

/** Convert SI lengths at the presentation boundary only. */
export function format(metres: number, unit: 'mm' | 'in'): string {
  return unit === 'mm' ? (metres * 1000).toFixed(2) : (metres / 0.0254).toFixed(3)
}
