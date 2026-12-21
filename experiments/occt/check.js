import { BRepSession } from '/sdk/kernel.js'

const workers = new Set()
const stats = {}
function check(value, message) {
  if (!value) throw Error(message)
}

// This experiment serializes requests. Aborting a synchronous OCCT call ends its worker.
function start(name) {
  const worker = new Worker('/' + name + '.js', { type: 'module' })
  workers.add(worker)
  function stop() {
    if (workers.delete(worker)) worker.terminate()
  }
  function send(data, signal, transfer = []) {
    check(workers.has(worker), 'Worker closed')
    signal.throwIfAborted()
    const call = Promise.withResolvers()
    const fail = reason => { stop(); call.reject(reason) }
    const abort = () => fail(signal.reason)
    const timeout = setTimeout(() => fail(Error('Worker timed out')), 90000)
    worker.onerror = e => fail(Error(e.message || 'Worker failed to load'))
    worker.onmessageerror = () => fail(Error('Invalid worker reply'))
    worker.onmessage = e => e.data.error ? fail(Error(e.data.error)) : call.resolve(e.data)
    signal.addEventListener('abort', abort, { once: true })
    try { worker.postMessage(data, transfer) } catch (error) { fail(error) }
    return call.promise.finally(() => {
      clearTimeout(timeout)
      signal.removeEventListener('abort', abort)
    })
  }
  return { send, stop }
}

const adapter = {
  name: 'replicad-opencascadejs 1.2.1',
  formats: ['step'],
  async open(format, step, signal) {
    const startMs = performance.now()
    const { send, stop } = start('reader')
    const { parts, initMs, linearBytes } = await send({ step }, signal, [step])
    check(linearBytes > 0, 'WASM memory unavailable')
    stats.imports.push({ initMs, openMs: performance.now() - startMs, linearBytes })
    return {
      shapeRevision: 1, parts, dispose: stop,
      minimum: (a, b, request) => send({ a: a.faceId, b: b.faceId }, request),
    }
  },
}

function pickPlane(session, z) {
  const [part] = session.parts
  const refs = []
  for (let i = 0; i < part.triangleFaces.length; i++) {
    const coords = part.positions.subarray(9 * i, 9 * i + 9)
    if ([2, 5, 8].every(j => Math.abs(coords[j] - z) < 1e-8)) refs.push(session.face(part.id, i))
  }
  check(refs.length === 2 && refs[0].faceId === refs[1].faceId, 'Plane map mismatch')
  return refs[0]
}

async function verify(session) {
  const [part] = session.parts
  const triangles = part.triangleFaces.length
  check(triangles === 12 && part.faceIds.length === 6, 'Unexpected topology')
  const counts = new Map()
  for (let i = 0; i < triangles; i++) {
    const id = session.face(part.id, i).faceId
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  check(counts.size === 6 && [...counts.values()].every(n => n === 2), 'Incomplete mapping')
  const low = pickPlane(session, 0), high = pickPlane(session, 0.025)
  for (const [a, b, z] of [[low, high, 0], [high, low, 0.025]]) {
    const answer = await session.minimum(a, b)
    check(answer.status === 'ok' && answer.provenance.source === 'brep', 'No B-Rep result')
    check(Math.abs(answer.metres - 0.025) < 1e-9, 'Unexpected distance')
    check(Math.abs(answer.witnesses[0][2] - z) < 1e-9 &&
      Math.abs(answer.witnesses[1][2] - (0.025 - z)) < 1e-9, 'Incorrect witness order')
    Object.assign(stats, { triangles, faces: counts.size, distanceMM: answer.metres * 1000,
      toleranceMetres: answer.toleranceMetres })
  }
}

async function verifyCurves(session) {
  check(session.parts.length === 2, 'Expected two separate occurrences')
  const sides = new Map()
  let firstMax = -Infinity, secondMin = Infinity
  for (const part of session.parts) {
    const { positions } = part
    for (let i = 0; i < positions.length; i += 3) {
      // Project on the centre line. The separating interval bounds the mesh gap below.
      const d = (35 * positions[i] + 12 * positions[i + 1]) / 37
      if (d < 0.02) firstMax = Math.max(firstMax, d)
      else secondMin = Math.min(secondMin, d)
      if (i % 9 !== 0) continue
      const [a,b,c] = [2,5,8].map(k => positions[i+k])
      if (a === b && b === c) continue
      const ref = session.face(part.id, i / 9)
      sides.set(ref.faceId, { ref, d })
    }
  }
  check(sides.size === 2, 'Expected two curved faces')
  const [first, second] = [...sides.values()].sort((a,b) => a.d - b.d)
  const answer = await session.minimum(first.ref, second.ref)
  check(answer.status === 'ok' && Math.abs(answer.metres - 0.025) < 1e-9, 'Cylinder distance')
  check(secondMin - firstMax > answer.metres + 1e-6, 'Mesh gap should exceed the CAD gap')
  const [p,q] = answer.witnesses
  check(Math.abs(Math.hypot(p[0], p[1]) - 0.005) < 1e-9 &&
    Math.abs(Math.hypot(q[0]-0.035, q[1]-0.012) - 0.007) < 1e-9, 'Invalid cylinder witnesses')
  stats.curveGapMM = answer.metres * 1000
  stats.meshLowerBoundMM = (secondMin - firstMax) * 1000
}

export async function run() {
  stats.imports = []
  const writer = start('fixture')
  const session = new BRepSession(adapter)
  try {
    const { step, volume, curved } = await writer.send({}, new AbortController().signal)
    writer.stop()
    check(Math.abs(volume - 30000) < 1e-6, 'Incorrect box volume')
    const controller = new AbortController()
    const pending = session.open('step', step.slice(0), controller.signal)
    controller.abort()
    await pending.then(() => check(false, 'Abort ignored'), error => check(error.name === 'AbortError', error))
    check(!workers.size && !session.parts.length, 'Cancelled import retained state')
    await session.open('step', step, new AbortController().signal)
    check(!step.byteLength, 'Input was not transferred')
    await verify(session)
    const previous = session.face(session.parts[0].id, 0)
    await session.open('step', curved)
    check(workers.size === 1, 'Previous worker is still active')
    await session.minimum(previous, previous).then(() => check(false, 'Stale face accepted'),
      error => check(error.message.includes('stale'), error))
    await verifyCurves(session)
    return { ...stats, volumeMM3: volume }
  } finally {
    writer.stop()
    session.dispose()
    check(!workers.size, 'Leaked a worker')
  }
}
