import type { ClearanceReport, PartPair } from '../sdk'

/** Cover every visible pair involving a moving part, or decline the entire check. */
export function movingPairs(ids: readonly string[], moving: readonly string[], limit: number): PartPair[] {
  const pairs: PartPair[] = []
  const visited = new Set<string>()
  for (const id of moving) {
    for (const other of ids) {
      if (other === id || visited.has(other)) continue
      if (pairs.length >= limit) throw Error('Too many pairs. Choose a pair in Clearance.')
      pairs.push([id,other])
    }
    visited.add(id)
  }
  return pairs
}

export function priorityReading(rows: ClearanceReport[]) {
  const rank = {crossing:2,contact:1,gap:0}
  return rows.reduce((best,row) => {
    if (row.status === best.status) return row.gapM < best.gapM ? row : best
    return rank[row.status] > rank[best.status] ? row : best
  })
}
