/** Labels describe user inputs and never imply a density. */
export type Material = { readonly name: string; readonly densityKgM3?: number }

export function materialValue(input: Material): Material {
  if (!input || typeof input.name !== 'string' || input.name.length > 60)
    throw Error('Invalid material name')
  const { densityKgM3 } = input
  if (densityKgM3 !== undefined && (!Number.isFinite(densityKgM3) || densityKgM3 <= 0))
    throw Error('Invalid density')
  return Object.freeze({ name: input.name.trim(), densityKgM3 })
}

/** Immutable assignment values, keyed by placement rather than display name. */
export class MaterialAssignments {
  private readonly ids: Set<string>
  private entries = new Map<string, Material>()

  constructor(occurrences: Iterable<string>) {
    this.ids = new Set(occurrences)
  }

  snapshot() { return new Map(this.entries) }

  apply(edits: ReadonlyMap<string, Material>) {
    const next = this.snapshot()
    for (const [id, input] of edits) {
      if (!this.ids.has(id)) throw Error('Unknown occurrence')
      const value = materialValue(input)
      if (!value.name && value.densityKgM3 === undefined) next.delete(id)
      else next.set(id, value)
    }
    this.entries = next
  }
}
