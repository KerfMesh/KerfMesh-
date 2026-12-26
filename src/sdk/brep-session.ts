import { PhysicalModel, validInertia } from './physics'
import { validateSurface } from './analytic'
import type { BRepDistance, BRepKernel, BRepModel, CadFormat, FaceRef, KernelDistance, KernelProperties, CadProperties, TessellatedPart } from './kernel'

function checkGeometry(part: TessellatedPart) {
  const { positions, normals, triangleFaces } = part
  if (!(positions instanceof Float32Array) || !positions.length || positions.length % 9 ||
      !(triangleFaces instanceof Uint32Array) || positions.length / 9 !== triangleFaces.length)
    throw Error('Incomplete triangle mapping')
  if (normals !== undefined && (!(normals instanceof Float32Array) || normals.length !== positions.length))
    throw Error('Incomplete normal data')
  for (let i = 0; i < positions.length; i++) {
    if (!Number.isFinite(positions[i]) || (normals && !Number.isFinite(normals[i])))
      throw Error('Non-finite tessellation')
  }
}

function indexParts(model: BRepModel) {
  if (model.omittedParts !== undefined && (!Number.isSafeInteger(model.omittedParts) || model.omittedParts < 0))
    throw Error('Invalid omitted part count')
  if (!Number.isSafeInteger(model.shapeRevision) || model.shapeRevision < 0 || !model.parts.length)
    throw Error('Invalid B-Rep revision or empty assembly')
  const index = new Map<string, TessellatedPart>()
  for (const part of model.parts) {
    if (!part.id || index.has(part.id)) throw Error('Invalid or duplicate instance')
    checkGeometry(part)
    const { faceIds, triangleFaces } = part
    const ids = new Set<string>()
    for (const id of faceIds) {
      if (!id?.trim() || ids.has(id)) throw Error('Invalid face identity')
      ids.add(id)
    }
    for (const face of triangleFaces) if (face >= faceIds.length) throw Error('Unknown face index')
    index.set(part.id, part)
  }
  return index
}

function checkedDistance(result: KernelDistance, kernel: string): BRepDistance {
  if (result.status === 'unavailable') {
    if (!result.reason.trim()) throw Error('Missing kernel diagnostic')
    return { status: 'unavailable', reason: result.reason }
  }
  const { metres, witnesses, toleranceMetres } = result
  if (result.status !== 'ok' || !Number.isFinite(metres) || metres < 0 ||
      !Number.isFinite(toleranceMetres) || toleranceMetres < 0 ||
      witnesses.length !== 2 || !witnesses.every(p => p.length === 3 && p.every(Number.isFinite)))
    throw Error('Invalid kernel distance')
  const [a, b] = witnesses
  const separation = Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2])
  const roundoff = 8 * Number.EPSILON * Math.max(metres, separation)
  if (!Number.isFinite(separation) || Math.abs(separation - metres) > toleranceMetres + roundoff)
    throw Error('Distance disagrees with witnesses')
  const { surfaces } = result
  if (surfaces !== undefined) {
    if (!Array.isArray(surfaces) || surfaces.length !== 2) throw Error('Invalid surface pair')
    validateSurface(surfaces[0])
    validateSurface(surfaces[1])
  }
  return { status: 'ok', metres, witnesses, toleranceMetres, ...(surfaces && { surfaces }),
    provenance: { source: 'brep', accuracy: 'kernel', kernel, toleranceMetres } }
}

function validateProperties(value: KernelProperties, face?: FaceRef) {
  const positive = (n?: number) => typeof n === 'number' && Number.isFinite(n) && n > 0
  if (!positive(value.surfaceAreaM2) ||
      (face ? !positive(value.faceAreaM2) : value.faceAreaM2 !== undefined))
    throw Error('Invalid B-Rep area')
  if (value.surface !== undefined) {
    if (!face) throw Error('Unexpected face geometry')
    validateSurface(value.surface)
  }
  if (value.solid === null) return value
  const { volumeM3, centerM, inertiaM5 } = value.solid
  if (!positive(volumeM3) || !Array.isArray(centerM) || centerM.length !== 3 ||
      !centerM.every(Number.isFinite)) throw Error('Invalid B-Rep solid properties')
  // A poorly resolved tensor must not suppress a valid mass and center.
  if (inertiaM5 !== undefined && !validInertia(inertiaM5)) {
    return { ...value, solid: { volumeM3, centerM } }
  }
  return value
}

interface ActiveModel {
  physics: PhysicalModel
  model: BRepModel
  index: Map<string, TessellatedPart>
  refs: WeakSet<FaceRef>
  lifetime: AbortController
}

function release(active?: ActiveModel) {
  active?.lifetime.abort()
  active?.model.dispose()
}

/** Per-document adapter owner. Opening is transactional and queries are revision-scoped. */
export class BRepSession {
  private active?: ActiveModel
  private loading?: AbortController
  private generation = 0
  private closed = false

  constructor(private readonly kernel: BRepKernel) {
    if (!kernel.name.trim()) throw Error('Missing kernel identity')
  }

  get kernelName() { return this.kernel.name }

  get physics() {
    if (!this.active) throw Error('No active CAD model')
    return this.active.physics
  }

  get previewWarning() { return this.active?.model.previewWarning }
  get omittedParts() { return this.active?.model.omittedParts ?? 0 }

  /** Borrowed read-only geometry for the renderer. */
  get parts(): readonly TessellatedPart[] { return this.active?.model.parts ?? [] }

  async motionParts(signal: AbortSignal) {
    const active = this.active
    if (!active?.model.motionParts) throw Error('Motion data unavailable.')
    if (this.omittedParts || this.previewWarning?.includes('Incomplete')) throw Error('Incomplete STEP assembly.')
    const parts = await active.model.motionParts(signal)
    signal.throwIfAborted()
    if (this.active !== active) throw Error('Assembly changed.')
    return parts
  }

  /** Keep the previous model usable until the candidate passes topology checks. */
  async open(format: CadFormat, bytes: ArrayBuffer, signal?: AbortSignal): Promise<void> {
    if (this.closed) throw Error('B-Rep session closed')
    signal?.throwIfAborted()
    if (!this.kernel.formats.includes(format)) throw Error('Unsupported CAD format')
    if (!bytes.byteLength) throw Error('Empty CAD file')
    const job = new AbortController()
    const pending = this.loading
    this.loading = job
    const request = signal ? AbortSignal.any([signal, job.signal]) : job.signal
    pending?.abort()
    let candidate: BRepModel | undefined
    try {
      request.throwIfAborted()
      candidate = await this.kernel.open(format, bytes, request)
      request.throwIfAborted()
      const index = indexParts(candidate)
      const previous = this.active
      this.active = { model: candidate, physics: new PhysicalModel(index.keys()), index, refs: new WeakSet(), lifetime: new AbortController() }
      this.generation++
      candidate = undefined
      this.loading = undefined
      release(previous)
    } finally {
      if (this.loading === job) this.loading = undefined
      candidate?.dispose()
    }
  }

  /** Resolve a renderer hit without deriving topology from coincident vertices. */
  face(partId: string, triangle: number): FaceRef | undefined {
    const active = this.active
    const part = active?.index.get(partId)
    if (!active || !part || !Number.isSafeInteger(triangle) ||
        triangle < 0 || triangle >= part.triangleFaces.length) return
    const ref = Object.freeze({ generation: this.generation, shapeRevision: active.model.shapeRevision,
      partId, faceId: part.faceIds[part.triangleFaces[triangle]] })
    active.refs.add(ref)
    return ref
  }

  /** Require a part borrowed from this revision and an optional pick on that same instance. */
  async properties(part: TessellatedPart, face?: FaceRef, signal?: AbortSignal): Promise<CadProperties> {
    const active = this.active
    if (!active || active.index.get(part.id) !== part ||
        (face && (!active.refs.has(face) || face.partId !== part.id)))
      throw Error('Foreign or stale property target')
    if (!active.model.properties) throw Error('This CAD adapter does not provide properties')
    const lifetime = active.lifetime.signal
    const request = signal ? AbortSignal.any([signal, lifetime]) : lifetime
    request.throwIfAborted()
    const result = await active.model.properties(part.id, face?.faceId, request)
    request.throwIfAborted()
    return { ...validateProperties(result, face), partId: part.id, faceId: face?.faceId, source: 'brep',
      generation: this.generation, shapeRevision: active.model.shapeRevision, kernel: this.kernel.name }
  }

  /** Only references issued by this session for its live revision are accepted. */
  async minimum(a: FaceRef, b: FaceRef, signal?: AbortSignal): Promise<BRepDistance> {
    const active = this.active
    if (!active || !active.refs.has(a) || !active.refs.has(b)) throw Error('Foreign or stale face')
    const lifetime = active.lifetime.signal
    const request = signal ? AbortSignal.any([signal, lifetime]) : lifetime
    request.throwIfAborted()
    const result = await active.model.minimum(a, b, request)
    request.throwIfAborted()
    return checkedDistance(result, this.kernel.name)
  }

  /** Abort imports and measurements and release the current model once. */
  dispose(): void {
    if (this.closed) return
    this.closed = true
    const previous = this.active
    this.active = undefined
    this.loading?.abort()
    release(previous)
  }
}
