import type { AnalyticSurface } from './analytic'
export { compareSurfaces, type AnalyticSurface, type ReferenceComparison } from './analytic'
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
  | { status: 'ok'; metres: number; witnesses: readonly [XYZ, XYZ]; toleranceMetres: number
      surfaces?: readonly [AnalyticSurface | null, AnalyticSurface | null] }

export type BRepDistance = Extract<KernelDistance, {status: 'unavailable'}> |
  (Extract<KernelDistance, {status: 'ok'}> & { provenance: BRepProvenance })

/** SI properties of one placed occurrence. Null solid means no verified volume. */
export interface KernelProperties {
  readonly surfaceAreaM2: number
  readonly faceAreaM2?: number
  readonly surface?: AnalyticSurface | null
  readonly solid: { readonly volumeM3: number; readonly centerM: XYZ } | null
}

export interface CadProperties extends KernelProperties {
  readonly partId: string
  readonly faceId?: string
  readonly kernel: string
  readonly source: 'brep'
  readonly generation: number
  readonly shapeRevision: number
}

/** Worker proxy for one immutable revision. Native objects remain behind the proxy. */
export interface BRepModel {
  /** Nonempty when parts of the display are missing or drawn at reduced detail. */
  readonly previewWarning?: string
  /** Placed parts with no triangles, absent from the display list. */
  readonly omittedParts?: number
  readonly shapeRevision: number
  readonly parts: readonly TessellatedPart[]
  properties?(partId: string, faceId: string | undefined, signal: AbortSignal): Promise<KernelProperties>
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

/** Uniform-density mass for a validated whole solid. Reject missing or nonphysical inputs. */
export function uniformMass(solid: KernelProperties['solid'], densityKgM3: number) {
  if (!solid || !(densityKgM3 > 0) || !Number.isFinite(densityKgM3)) return null
  const massKg = solid.volumeM3 * densityKgM3
  if (!(massKg > 0) || !Number.isFinite(massKg)) return null
  return { massKg, densityKgM3 }
}
