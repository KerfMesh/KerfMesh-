/** Framework-neutral entry point for a host, solver worker or headless study. */
export * from './kernel'
export { MissingCompanions, type Companion } from '../lib/interchange/companions'
export { createMeshRegistry, meshFormats, type MeshFormat, type MeshExtension } from '../lib/interchange'
export { partsCSV, readMassStudy, assemblyMass, type MassStudy, type Occurrence, type MassScope, type Material } from './assembly-mass'
export { principalInertia, PhysicalModel, standardGravity, bodyProperties, momentAboutAxis, validVector,
  type Tensor, type RigidBody, type Vector3SI } from './physics'
export { MaterialAssignments, materialValue } from '../lib/materials'
export { packProject, unpackProject, projectLimit } from '../lib/project'
export { projectExtension, projectBase, isProject } from '../lib/project/filename'
export { driveLinks, maxFollowers, type DriveLink, jointPoses, checkedMotion, centeredFrame, type JointFrame, type JointPose,
  type Axis, type MotionStudy, type Link } from '../lib/motion'
export { reviewResult, reviewInputs, type ReviewLimits, type ReviewResult } from './review'
export { surfaceQuery, meshClearance, clearanceQuery, type ClearanceReport, type PartPair } from './geometry/clearance'
export { scanClearance, maxSamples, type MotionRange, type RangeReport, type PairScan } from './geometry/motion-range'
export type { SlideSweep } from './geometry/slide-sweep'
export type { RotationSweep } from './geometry/rotation-sweep'
export { formatFor, guideRevision, importFormats, searchFormats, stepSchema, planImport, type FormatInfo } from '../lib/interchange/compatibility'
export { packReview, openReview, type ReviewCamera, type ReviewView, type ReviewDraft, type ReviewAnchor } from './review-package'
export type { FeatureKind, FeatureMeasure, SinglePick } from './feature-dimensions'
export { inspectDimensions, saveFeature, dimensionText, dimensionStatus, saveDimension, openDimensions, packDimensions, dimensionsCSV,
  maxDimensions, type SavedDimension, type DimensionText } from './annotations'
export { dimensionWriter } from './annotations'
export { matchesDimension, limitMargin, revisionSummary, unitOf } from './dimension-inspection'
