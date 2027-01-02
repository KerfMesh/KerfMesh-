// Optional STEP integration. Run node --import tsx tests/rotor-step.mjs <dist>
// with the pinned replicad-opencascadejs 1.2.1 distribution outside this repo.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {importModel} from '../public/step/geometry.js'
import {verify} from '../public/step/runtime.js'
import {inferMotion,sweep,reading,advance,response,outerBody,testStop,clearance} from '../src/sdk/assembly-motion.ts'
import {contactPair} from '../src/sdk/linkage/impact.ts'
import {contactScan} from '../src/sdk/linkage/contact-scan.ts'

const file=ext=>resolve(process.argv[2],'replicad_single.'+ext)
for(const ext of ['js','wasm'])await verify(readFileSync(file(ext)),ext)
const imported=await import(pathToFileURL(file('js')).href)
const init=imported.default.default??imported.default
const bytes=new Uint8Array(readFileSync(new URL('../public/step/kestrel.step',import.meta.url)))
const {parts}=importModel(await init(),bytes.buffer,true)
const plan=inferMotion(parts).plans[0]
const s=sweep(parts,plan)
assert.equal(parts.length,64)
assert.equal(s.members.length,52)
assert.ok(s.cycle&&s.residual<1e-6)
assert.equal(s.rods.length,4)
const rest={q:0,speed:0}
const load={density:2700,force:[0,0,0],gravity:[0,0,0],torque:0,thrust:0,damping:0}
const inertia=response(s,rest,load).inertia
assert.ok(inertia>.017&&inertia<.018)
assert.deepEqual(advance(s,rest,load),{q:0,speed:0,stopped:false})
const held=advance(s,rest,{...load,torque:inertia,friction:2*inertia})
assert.ok(held.stalled&&held.q===0&&held.speed===0)
const moving={...load,torque:inertia,friction:inertia*.25}
const run=dt=>{
 let x=rest
 for(let i=0;i<Math.round(1/dt);i++)x=advance(s,x,moving,dt)
 return x
}
const x=run(1/240),fine=run(1/480)
assert.ok(Math.abs(x.q-fine.q)<1e-7&&Math.abs(x.speed-fine.speed)<1e-7)
assert.ok(x.q>.37&&x.q<.38)
for(let i=0;i<s.followers.length;i++)assert.ok(Math.abs(reading(s,x.q,8+i))>1e-4)
for(const id of s.rods){
 const cut=parts.filter((_,i)=>i!==id)
 assert.throws(()=>sweep(cut,plan),/Assembly changed/)
 assert.throws(()=>sweep(cut,inferMotion(cut).plans[0]),/Unclosed rotor branch/)
}
// A blade root still shares its STEP parent and bore line after the bolt
// disappears. The 0.5 mm fork clearance does not make a rigid connection.
const unbolted=parts.filter(p=>p.name!=='Blade bolt')
assert.equal(unbolted.length,60)
assert.throws(()=>sweep(unbolted,inferMotion(unbolted).plans[0]),/No moving drive path/)
const id=outerBody(s,parts),stop=testStop(s,parts,id,.125,.01)
const gap=await contactScan(contactPair(s,parts,id,stop))
gap[gap.length-1]=gap[0]
const contact={source:s,gap,restitution:0}
let hit=rest
for(let n=0;n<720&&!hit.stopped;n++)hit=advance(s,hit,{...moving,contact})
assert.ok(hit.stopped&&hit.impulse>0&&hit.speed===0)
assert.ok(hit.q>0&&hit.q<Math.PI/4&&Math.abs(clearance(contact,hit.q))<1e-10)
const away=advance(s,hit,{...moving,contact,torque:-inertia})
assert.ok(away.speed<0&&clearance(contact,away.q)>0)
console.log({parts:parts.length,moving:s.members.length,inertia,closureM:s.residual,
 shaftRad:x.q,convergenceRad:Math.abs(x.q-fine.q),rejectedMissingLinks:s.rods.length,
 jamDeg:hit.q*180/Math.PI,impulseNs:hit.impulse})
