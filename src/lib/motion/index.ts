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

export type MotionStudy = {
  readonly frame: JointFrame
} & (
  | { readonly kind: 'revolute'; readonly angleRad: number; readonly link?: Link }
  | { readonly kind: 'prismatic'; readonly distanceM: number; readonly link?: never }
)

export interface JointPose {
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
  const { kind, link } = study
  if (kind === 'prismatic') {
    const { distanceM } = study
    if (link !== undefined || !Number.isFinite(distanceM) || Math.abs(distanceM) > 0.1)
      throw Error('Invalid slide travel')
    return { kind, frame, distanceM }
  }
  if (kind !== 'revolute' || !Number.isFinite(study.angleRad) || Math.abs(study.angleRad) > Math.PI * 2)
    throw Error('Invalid joint rotation')
  const { angleRad } = study
  if (link === undefined) return { kind, frame, angleRad }
  if (!link || link.partId === partId || !ids.has(link.partId)) throw Error('Choose a different follower')
  const { input, output, reverse } = link
  if (![input,output].every(n => Number.isInteger(n) && n >= 1 && n <= 10000) || typeof reverse !== 'boolean')
    throw Error('Ratio terms must be whole numbers from 1 to 10,000')
  return { kind, frame, angleRad, link: { partId: link.partId, originM: point(link.originM), input, output, reverse } }
}

/** Solve a single ground-referenced joint and optional ideal parallel-shaft drive. */
export function jointPoses(study: MotionStudy, ids: ReadonlySet<string>): JointPose[] {
  const checked = checkedMotion(study, ids)
  const { partId, originM, direction } = checked.frame
  if (checked.kind === 'prismatic')
    return [{ kind: checked.kind, partId, originM, direction, angleRad: 0, distanceM: checked.distanceM }]
  const { angleRad, link } = checked
  const poses: JointPose[] = [{ kind: checked.kind, partId, originM, direction, angleRad, distanceM: 0 }]
  if (link) poses.push({ kind: checked.kind, partId: link.partId, originM: link.originM, direction, distanceM: 0,
    angleRad: angleRad * (link.reverse ? -1 : 1) * link.input / link.output })
  return poses
}
