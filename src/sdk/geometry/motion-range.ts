import { sweepRotations, type RotationSweep } from './rotation-sweep'
import { checkedMotion, type MotionStudy } from '../../lib/motion'
import { sweepSlides, type SlideSweep } from './slide-sweep'
import { meshClearance, type ClearanceQuery, type ClearanceReport } from './clearance'

export type MotionRange = { samples: number } & (
  | { kind: 'revolute'; startRad: number; endRad: number }
  | { kind: 'prismatic'; startM: number; endM: number }
)
export interface PairScan {
  readings: ClearanceReport[]
  /** Zero-based indices in traversal order. */
  minimum: number
  firstCrossing?: number
  /** Independent full-interval check for prismatic ranges only. */
  sweep?: SlideSweep
  /** First contact over the full driver arc, separate from discrete readings. */
  rotation?: RotationSweep
}
export interface RangeReport {
  poses: MotionStudy[]
  pairs: PairScan[]
}

export const maxSamples = 61

/** Validate before copying buffers and again inside the worker. */
export function rangePoses(query: ClearanceQuery, range: MotionRange): MotionStudy[] {
  const ids = new Set(query.visible)
  const study = checkedMotion(query.study, ids)
  if (range.kind !== study.kind) throw Error('The range must match the joint type.')
  const { samples } = range
  if (!Number.isInteger(samples) || samples < 2 || samples > maxSamples)
    throw Error('Choose 2 to ' + maxSamples + ' whole samples.')
  const [start,end] = range.kind === 'revolute' ? [range.startRad,range.endRad] : [range.startM,range.endM]
  const limit = study.kind === 'revolute' ? 2 * Math.PI : 0.1
  if (![start,end].every(n => Number.isFinite(n) && Math.abs(n) <= limit))
    throw Error(study.kind === 'revolute' ? 'Enter angles from −360° to 360°.' : 'Enter travel from −100 to 100 mm.')
  if (start === end) throw Error('Choose different start and end positions.')
  const triangles = query.surfaces.reduce((n,s) => n + s.positions.length / 9, 0)
  if (triangles * samples > 1_000_000) throw Error('Too many triangles across samples. Reduce samples or select a smaller pair.')
  // Pin both endpoints, including reverse scans, without accumulating step error.
  return Array.from({length:samples}, (_,i) => {
    const x = i === samples - 1 ? end : start + (end - start) * (i / (samples - 1))
    return study.kind === 'revolute' ? { ...study, angleRad:x } : { ...study, distanceM:x }
  })
}

/** Keep discrete readings independent of both continuous path checks. */
export function scanClearance(query: ClearanceQuery, range: MotionRange,
  progress?: (completed: number) => void): RangeReport {
  const poses = rangePoses(query,range)
  const pairs: PairScan[] = query.pairs.map(() => ({ readings:[], minimum:0 }))
  if (range.kind === 'prismatic') {
    const sweeps = sweepSlides({...query,study:poses[0]},range.endM)
    sweeps.forEach((sweep,i) => pairs[i].sweep = sweep)
  }
  for (const [index,study] of poses.entries()) {
    const reports = meshClearance({...query,study})
    if (index === 0 && range.kind === 'revolute') {
      const sweeps = sweepRotations({...query,study},range.endRad,reports)
      sweeps.forEach((sweep,i) => pairs[i].rotation = sweep)
    }
    reports.forEach((report,i) => {
      const pair = pairs[i]
      pair.readings.push(report)
      if (pair.rotation?.status === 'separated' && report.status !== 'gap')
        pair.rotation = {status:'uncertain'}
      if (report.gapM < pair.readings[pair.minimum].gapM) pair.minimum = index
      if (report.status === 'crossing') pair.firstCrossing ??= index
    })
    progress?.(index + 1)
  }
  return { poses, pairs }
}
