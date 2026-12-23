import type { ClearanceReport, PartPair } from './geometry/clearance'
import { meshProvenance } from './kernel'

export interface ReviewLimits {
  axis:'x'|'y'|'z'
  nominalMM:number
  toleranceMM:number
  minimumMM:number
}

export function reviewInputs(values:ReviewLimits) {
  if (!['x','y','z'].includes(values.axis)) throw Error('Choose a world axis.')
  if (!Number.isFinite(values.nominalMM) || values.nominalMM<=0) throw Error('Enter a positive nominal size.')
  if (![values.minimumMM,values.toleranceMM].every(n=>Number.isFinite(n) && n>=0))
    throw Error('Enter a non-negative tolerance and minimum gap.')
  return {...values}
}

// A displayed zero margin must not appear as an unqualified pass or fail.
export function comparison(marginMM:number) {
  if (Math.abs(marginMM)<.0005) return 'At limit'
  return marginMM>0 ? 'Within limit' : 'Outside limit'
}

/** Compare full-precision values. A display mesh has no guaranteed CAD accuracy. */
export function reviewResult(limits:ReviewLimits,pair:PartPair,extentMM:number,gap:ClearanceReport) {
  const checked=reviewInputs(limits)
  if (pair[0]===pair[1] || gap.pair[0]!==pair[0] || gap.pair[1]!==pair[1]) throw Error('The review pair changed.')
  if (![extentMM,gap.gapM].every(n=>Number.isFinite(n) && n>=0) || !gap.ends.flat().every(Number.isFinite))
    throw Error('No valid reading for this pair.')
  const deviationMM=extentMM-checked.nominalMM
  const gapMM=gap.gapM*1000
  const marginMM=gapMM-checked.minimumMM
  return {
    provenance:meshProvenance,limits:checked,
    dimension:{extentMM,deviationMM,comparison:comparison(checked.toleranceMM-Math.abs(deviationMM))},
    clearance:{gapMM,marginMM,status:gap.status,witnessesM:gap.ends,
      comparison:gap.status==='gap' ? comparison(marginMM) : gap.status==='contact' ? 'Contact' : 'Crossing'},
  }
}
export type ReviewResult=ReturnType<typeof reviewResult>
