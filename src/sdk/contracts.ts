import type { MeshReadOptions } from './import-progress'
export type { MeshReadOptions, ImportProgress } from './import-progress'
import type { JointPose } from '../lib/motion'
import type { Part } from './document'
import type { MeasurementProvenance, BRepSession, FaceRef, AnalyticSurface, ReferenceComparison } from './kernel'
export type { Appearance, Surface, BaseMap, Pixels, Wrap } from './texture'
export type { Part, Group, Action, TreeRow } from './document'

export type Snap = 'surface' | 'vertex' | 'edge' | 'face' | 'part' | 'circle' | 'midpoint'
export type ViewerSnap = Snap | 'cad'
export type XYZ = [number, number, number]

export type FeatureInfo = {
  anchor: XYZ
  /** Session-local occurrence and topology identity for a CAD witness. */
  cadFace?: FaceRef
  surface?: AnalyticSurface | null
  length?: number
  area?: number
  radius?: number
  residual?: number
}

export type DimensionTriangle = {
  foot: 0 | 1
  base: XYZ
  offsetMM: number
  diagonalMM: number
  facet: boolean
}

export type SectionFill = 'open' | 'solid' | 'hatch' | 'cross'
export type CapReport = { busy:boolean; failed:boolean; filled:number; open:number; skipped:number
  issues?:{id:string;reason:string}[] }
export type Section = { axis:'x'|'y'|'z'; fraction:number; flipped:boolean; fill?:SectionFill }
export type Metric = 'minimum' | 'toA' | 'toB' | 'common'
export type DistanceWitness = {part:string; pointM:XYZ}
// For mixed references the line or axis always comes first.
export type AngleReference = {
  kind:'lines'|'planes'|'line-plane'|'axes'|'axis-plane'
  directions:[XYZ,XYZ]
}
export type Reading = {
  pairLinks?:import('./feature-dimensions').PairLinks
  single?: import('./feature-dimensions').SinglePick
  angleReference?:AngleReference
  /** Absent on empty readings and legacy adapters. Decimal precision is independent. */
  provenance?: MeasurementProvenance
  method?: Metric
  reference?: string
  common?: boolean
  extended?: boolean
  unavailable?: string
  features?: FeatureInfo[]
  deltaMM?: [number,number,number]
  triangle?: DimensionTriangle & { screen: { x: number; y: number } }
  guides?: { x: number; y: number }[]
  /** World-space witnesses of a completed distance, in occurrence order. */
  witnesses?:[DistanceWitness,DistanceWitness]
  markers: { x: number; y: number }[]
  mm?: number
  angle?: number
  outline?: string
  comparison?: ReferenceComparison
  cadFaces?: readonly FaceRef[]
  incompleteCad?: boolean
  labels?: string[]
  calculating?: boolean
  error?: string
}

export type View = 'iso' | 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom'
export type CubeFace = { name: Exclude<View, 'iso'>; transform: string; axes?: readonly (readonly [number, number])[] }

export interface JointGuide {
  readonly witness?: boolean
  readonly pivot: readonly [number, number]
  readonly tip: readonly [number, number]
}
export type DisplayMode = 'shaded' | 'edges' | 'wireframe' | 'hlr' | 'hlv'

export interface DrawStats {
  readonly vertexBytes:number
  readonly navigationParts?:number
  readonly reducedDraws?:number
  /** Matching occurrences in the document, including hidden ones. */
  readonly sharedParts?:number
  readonly instancedParts?:number
  readonly instanceDraws?:number
  /** WebGL calls in the last shaded frame, including independent draws. */
  readonly drawCalls?:number
  readonly samples:number
  readonly firstDrawMs?:number
  readonly medianMs?:number
  readonly p95Ms?:number
}

/** A staged mesh document belongs to its caller until commit or disposal. */
export interface PreparedMesh {
  commit(startedAtMs:number):void
  dispose():void
}

export interface Renderer {
  /** Opt into close-up clip lighting for the loaded scene. Loading another scene resets it. */
  lightCloseup?(centerM:XYZ, radiusM:number):void
  /** Only for a viewport loaded with createClipPlayer(...).parts. */
  presentClip?(frame: readonly import('./clip-player').ClipPose[]):void
  prepareMesh?(parts:Part[],signal:AbortSignal,progress:(count:number)=>void):Promise<PreparedMesh>
  /** Recent CPU draw or WebGL submission durations. Excludes idle time. */
  drawStats?():DrawStats
  /** Enable temporary lower detail while navigating dense CPU scenes. */
  setNavigationPreview?(enabled:boolean):void
  /** Switch this viewport only. A superseded request returns false. Loading resets to shaded. */
  setDisplayMode?(mode:DisplayMode): Promise<boolean>
  /** Rest-pose world bounds center in metres. */
  center?(id: string): XYZ
  /** Temporary display-only poses. Passing an empty list restores the assembly. */
  motion?(poses: readonly JointPose[], project?: (guides: JointGuide[]) => void, witness?: [XYZ, XYZ]): void
  /** Graphics backend currently attached to the viewport. */
  readonly backend: 'WebGL' | 'CPU'
  /** Replace geometry in metres. Supply performance.now() at import start to include decoding. */
  load(parts: Part[], cad?: BRepSession, startedAtMs?:number): void
  /** Update visibility, selection, theme and sample explosion. */
  sync(hidden: ReadonlySet<string>, id: string, dark: boolean, lift: number, sourceColors?: boolean): void
  /** Fit visible parts. Supply a preset or a world vector from target to eye to reorient. */
  fit(view?: View | XYZ): void
  /** Scale camera zoom about the orbit target. */
  zoom?(factor: number): void
  /** Begin or reset a two-point reading, or return to selection with null. */
  measure(mode: ViewerSnap | null, keepFirst?: boolean): void
  /** Switch the dimension between minimum and perpendicular distances for the same pair. */
  measureMethod(method: Metric): void
  /** Select a visible part as a measurement target. */
  measurePart(id: string): void
  /** Set the world cut and return its coordinate in millimetres. Null removes the cut. */
  section(cut: Section | null): number
  /** Follow the camera until replaced or cleared with an empty point list. */
  projectDimensions?(points:readonly XYZ[],report?:(points:Reading['markers'])=>void):void
  reviewCamera?():import('./review-package').ReviewCamera
  restoreCamera?(camera:import('./review-package').ReviewCamera):void
  /** Project a static world-space gap on every camera redraw. */
  gapWitness?(ends?:[XYZ,XYZ],report?:(value:Reading)=>void):void
  /** World bounds in millimetres. */
  size(id: string): number[]
  /** Release listeners and rendering resources. */
  dispose(): void
}

export interface ViewerServices<Target, Source> {
  /** Attach a renderer to an application-owned surface. */
  createViewer(target: Target, pick: (id: string) => void, orient?: (faces: CubeFace[]) => void,
    report?: (reading: Reading) => void, caps?: (state:CapReport)=>void, navigation?:(active:boolean)=>void): Renderer
  /** Parse local model data with explicit metres per source unit. */
  read(source: Source, scale: number, signal: AbortSignal, companions?: readonly Source[], options?:MeshReadOptions): Promise<Part[]>
  /** Start an optional CAD worker after consent. */
  openStep?(source: Source | undefined, signal: AbortSignal): Promise<BRepSession>
  /** Create a fresh sample assembly. */
  sample(): Part[]
}
