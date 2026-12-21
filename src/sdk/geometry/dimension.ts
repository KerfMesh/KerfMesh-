import { Vector3 } from 'three'
import type { XYZ } from './features'
import type { Analysis } from './projection'

export type DimensionTriangle = {
  foot: 0 | 1
  base: XYZ
  offsetMM: number
  diagonalMM: number
  facet: boolean
}

/** The normal spans the two existing endpoints. Choose the third corner on the reference. */
export function dimensionTriangle(analysis: Analysis, method: 'toA' | 'toB' | 'common'): DimensionTriangle | undefined {
  const projection = analysis[method]
  if (!projection?.ends) return
  const ends = projection.ends.map(x => new Vector3(...x))
  const anchors = analysis.features.map(f => new Vector3(...f.anchor))
  const offset = (i: number) => ends[i].distanceToSquared(anchors[i])
  // A common normal has two valid bases. Prefer the longer one to avoid a collapsed diagram.
  const foot = method === 'common' ? (offset(0) >= offset(1) ? 0 : 1) : method === 'toA' ? 0 : 1
  const base = projection.facetBase ? new Vector3(...projection.facetBase) : anchors[foot]
  return {
    foot, base: base.toArray(), facet: !!projection.facetBase,
    offsetMM: ends[foot].distanceTo(base)*1000,
    diagonalMM: ends[1-foot].distanceTo(base)*1000,
  }
}
