import type { Part, XYZ } from './contracts'

/** The mesh reader cannot supply a bound on the original surface error. */
export const meshProvenance = Object.freeze({
  source: 'mesh', accuracy: 'approximate', toleranceMetres: null,
} as const)

export interface BRepProvenance {
  readonly source: 'brep'
  readonly accuracy: 'kernel'
  readonly kernel: string
  readonly toleranceMetres: number
}

export type MeasurementProvenance = typeof meshProvenance | BRepProvenance
export type CadFormat = 'step' | 'iges'

/** Display geometry in world metres. Each triangle indexes a face in this instance. */
export interface TessellatedPart extends Part {
  readonly faceIds: readonly string[]
  readonly triangleFaces: Uint32Array
}

export interface FaceRef {
  readonly generation: number
  readonly shapeRevision: number
  readonly partId: string
  readonly faceId: string
}

export type KernelDistance =
  | { status: 'unavailable'; reason: string }
  | { status: 'ok'; metres: number; witnesses: readonly [XYZ, XYZ]; toleranceMetres: number }

export type BRepDistance = Extract<KernelDistance, {status: 'unavailable'}> |
  (Extract<KernelDistance, {status: 'ok'}> & { provenance: BRepProvenance })

/** Worker proxy for one immutable revision. Native objects remain behind the proxy. */
export interface BRepModel {
  /** Nonempty when parts of the display are missing or drawn at reduced detail. */
  readonly previewWarning?: string
  readonly shapeRevision: number
  readonly parts: readonly TessellatedPart[]
  /** Minimum over the bounded faces. Return world-space witnesses in A/B order. */
  minimum(a: FaceRef, b: FaceRef, signal: AbortSignal): Promise<KernelDistance>
  /** Release this model's resources synchronously without throwing, including outstanding jobs. */
  dispose(): void
}

/** Implementations initialize lazily and own partial resources until open succeeds. */
export interface BRepKernel {
  readonly name: string
  readonly formats: readonly CadFormat[]
  /** Each call returns a fresh model. The input buffer may be transferred. */
  open(format: CadFormat, bytes: ArrayBuffer, signal: AbortSignal): Promise<BRepModel>
}

export { BRepSession } from './brep-session'
