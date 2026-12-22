// Optional native smoke test. Pass the verified replicad-opencascadejs 1.2.1 dist directory.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { importModel, minimum, properties } from '../public/step/geometry.js'
import { surface } from '../public/step/properties.js'
import { verify } from '../public/step/runtime.js'
import { compareSurfaces } from '../src/sdk/analytic.ts'

const file = ext => resolve(process.argv[2], 'replicad_single.' + ext)
for (const ext of ['js','wasm']) await verify(readFileSync(file(ext)), ext)
const { default: init } = await import(pathToFileURL(file('js')).href)
const oc = await init()
const raw = readFileSync(new URL('../public/step/spacing.step', import.meta.url), 'utf8')
  .replace("#21 = DIRECTION('',(0.,0.,1.));", "#21 = DIRECTION('',(0.,1.,0.));")
const { parts } = importModel(oc, new TextEncoder().encode(raw).buffer)
const [a,b] = parts.map(part => part.faceIds)
const compare = (i,j) => compareSurfaces(...minimum(i,j).surfaces)
const axis = compare(a[0],b[0])
assert.equal(axis.angleRad, Math.PI/2)
assert.ok(Math.abs(axis.spacingM - 0.035) < 1e-12)
assert.deepEqual(compare(a[1],a[2]), { reference: 'planes', angleRad: 0, spacingM: 0.02 })
assert.deepEqual(compare(a[0],b[1]), { reference: 'axis-plane', angleRad: 0, spacingM: 0.02 })

const center = new oc.gp_Pnt(10,20,-5)
const maker = new oc.BRepPrimAPI_MakeSphere(center,12)
const shape = maker.Shape()
const it = new oc.TopExp_Explorer(shape,oc.TopAbs_ShapeEnum.TopAbs_FACE)
const current = it.Current()
const sphere = oc.TopoDS.Face(current)
try {
  assert.deepEqual(surface(oc,sphere), { kind: 'sphere', centerM: [0.01,0.02,-0.005], radiusM: 0.012 })
} finally {
  for (const value of [sphere,current,it,shape,maker,center]) value.delete()
}
console.log('Verified rotated STEP axes, supporting planes and a native sphere')


// Tilt the placed roller 45° around X. A wrong matrix sign, frame or length
// conversion is observable even if the diagonal entries look plausible.
const tilted = raw.replace("#21 = DIRECTION('',(0.,1.,0.));", "#21 = DIRECTION('',(0.,1.,1.));")
const roller = importModel(oc, new TextEncoder().encode(tilted).buffer).parts[1]
const { inertiaM5: t, volumeM3 } = properties(roller.id).solid
const axial = volumeM3 * 0.007**2 / 2
const radial = volumeM3 * (3 * 0.007**2 + 0.02**2) / 12
for (const [actual, expected] of [[t.xx,radial], [t.yy,(radial+axial)/2], [t.zz,(radial+axial)/2],
  [t.yz,(axial-radial)/2], [t.xy,0], [t.xz,0]]) {
  assert.ok(Math.abs(actual - expected) < radial * 1e-5, JSON.stringify({actual, expected, t}))
}
console.log('Verified placed 45° cylinder tensor in m⁵')
