type Vector = readonly [number, number, number]
export type Axis = 'X' | 'Y' | 'Z'
export interface JointFrame {
  readonly partId: string
  readonly originM: Vector
  readonly direction: Vector
  readonly reference: Axis | 'Cylinder'
}

export interface Link {
  readonly partId: string
  readonly originM: Vector
  readonly input: number
  readonly output: number
  readonly reverse: boolean
}

export interface DriveLink extends Link {
  readonly from: string
}

export const maxFollowers = 12

export type MotionStudy = {
  readonly frame: JointFrame
  readonly strokesM?: Vector
  readonly coupling?: 'auto' | 'assembly'
} & (
  | { readonly kind: 'revolute'; readonly angleRad: number; readonly link?: Link; readonly links?: readonly DriveLink[] }
  | { readonly kind: 'prismatic'; readonly distanceM: number; readonly link?: never; readonly links?: never }
)

export interface JointPose {
  /** Absolute world-space solution for a linkage member. Never serialized. */
  readonly solved?: { rotation: [number,number,number,number]; translation: Vector }
  readonly kind: MotionStudy['kind']
  readonly partId: string
  readonly originM: Vector
  readonly direction: Vector
  readonly angleRad: number
  readonly distanceM: number
}

const axes: Record<Axis, Vector> = { X: [1,0,0], Y: [0,1,0], Z: [0,0,1] }

/** World axes through the display bounds in the imported pose. */
export function centeredFrame(partId: string, originM: Vector, reference: Axis): JointFrame {
  return { partId, originM, direction: [...axes[reference]], reference }
}

function point(v: Vector): Vector {
  if (!Array.isArray(v) || v.length !== 3 || !v.every(n => Number.isFinite(n) && Math.abs(n) <= 1e12))
    throw Error('Invalid joint coordinates')
  return [v[0], v[1], v[2]]
}

/** A single legacy follower always takes its input directly from the driver. */
export function driveLinks(study: MotionStudy): readonly DriveLink[] {
  return study.links ?? (study.link ? [{ ...study.link, from: study.frame.partId }] : [])
}

function strokes(s:MotionStudy){
  if(s.strokesM===undefined)return {}
  const strokesM=point(s.strokesM)
  if(s.kind!=='revolute'||s.coupling!=='auto'||strokesM.some(x=>Math.abs(x)>.005))throw Error('Invalid actuator strokes')
  return {strokesM}
}
function coupling(s: MotionStudy) {
  const controls=strokes(s)
  if (s.coupling === undefined) return {}
  if ((s.coupling !== 'auto' && s.coupling !== 'assembly') || s.link !== undefined || s.links !== undefined)
    throw Error('Invalid assembly coupling')
  return { coupling: s.coupling,...controls }
}

/** IDs refer to placements in this document. Angles and travel are absolute from rest. */
export function checkedMotion(study: MotionStudy, ids: ReadonlySet<string>): MotionStudy {
  const f = study?.frame
  if (!f || !ids.has(f.partId)) throw Error('Unknown joint driver')
  const { partId, reference } = f
  const direction = point(f.direction)
  if (typeof reference !== 'string' || Math.abs(Math.hypot(...direction) - 1) > 1e-8 ||
      (reference !== 'Cylinder' && (!Object.hasOwn(axes, reference) ||
        axes[reference].some((n,i) => n !== direction[i])))) throw Error('Invalid joint direction')
  const frame = { partId, originM: point(f.originM), reference, direction }
  const { kind, link, links } = study
  const scope = coupling(study)
  if (kind === 'prismatic') {
    const { distanceM } = study
    if (link !== undefined || links !== undefined || !Number.isFinite(distanceM) || Math.abs(distanceM) > 0.1)
      throw Error('Invalid slide travel')
    return { kind, frame, distanceM, ...scope }
  }
  if (kind !== 'revolute' || !Number.isFinite(study.angleRad) || Math.abs(study.angleRad) > Math.PI * 2)
    throw Error('Invalid joint rotation')
  const { angleRad } = study
  if (links === undefined && link === undefined) return { kind, frame, angleRad, ...scope }
  if (links !== undefined && (link !== undefined || !Array.isArray(links) ||
      links.length < 2 || links.length > maxFollowers)) throw Error('Invalid drive connections')
  if (link !== undefined && (!link || typeof link !== 'object')) throw Error('Invalid joint follower')
  const ratios = new Map([[partId, 1]])
  const clean: DriveLink[] = []
  for (const edge of driveLinks(study)) {
    if (!edge || !ids.has(edge.partId) || ratios.has(edge.partId))
      throw Error('Each follower must be a different part')
    const { from, input, output, reverse } = edge
    const parent = ratios.get(from)
    if (parent === undefined) throw Error('Choose the driver or an earlier follower as the input')
    if (![input, output].every(n => Number.isInteger(n) && n >= 1 && n <= 10000) || typeof reverse !== 'boolean')
      throw Error('Ratio terms must be whole numbers from 1 to 10,000')
    const ratio = parent * input / output
    if (ratio < 1e-6 || ratio > 1e6) throw Error('Combined ratio must stay between 1:1,000,000 and 1,000,000:1')
    ratios.set(edge.partId, ratio)
    clean.push({ from, partId: edge.partId, originM: point(edge.originM), input, output, reverse })
  }
  if (links !== undefined) return { kind, frame, angleRad, links: clean }
  const { from, ...single } = clean[0]
  return { kind, frame, angleRad, link: single }
}

/** Resolve each absolute pose from its parent, never from a previous animation frame. */
export function jointPoses(study: MotionStudy, ids: ReadonlySet<string>): JointPose[] {
  const checked = checkedMotion(study, ids)
  if (checked.coupling) throw Error('Assembly motion requires a STEP assembly solver')
  const { partId, originM, direction } = checked.frame
  if (checked.kind === 'prismatic')
    return [{ kind: checked.kind, partId, originM, direction, angleRad: 0, distanceM: checked.distanceM }]
  const { angleRad } = checked
  const poses: JointPose[] = [{ kind: checked.kind, partId, originM, direction, angleRad, distanceM: 0 }]
  const angles = new Map([[partId, angleRad]])
  for (const edge of driveLinks(checked)) {
    const angle = angles.get(edge.from)! * (edge.reverse ? -1 : 1) * edge.input / edge.output
    angles.set(edge.partId, angle)
    poses.push({ kind: checked.kind, partId: edge.partId, originM: edge.originM, direction, distanceM: 0, angleRad: angle })
  }
  return poses
}
