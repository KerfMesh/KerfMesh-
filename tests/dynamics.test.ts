import test from 'node:test'
import assert from 'node:assert/strict'
import { solve } from '../src/sdk/solve'
import { reactions,simulate,type Study } from '../src/sdk/dynamics'
const fixture:Study={version:1,revision:4,units:'SI',hz:120,seconds:1,gravity:[0,0,0],massKg:2,
 body:{center:[.5,1,0],size:[1,1,.04]},obstacles:[]}
test('free fall, applied force, torque, rest, cancellation and reactions',async()=>{
 const fall=await solve({...fixture,gravity:[0,-9.81,0],force:[4,0,0],torque:[0,-.1,0]})
 const p=fall.frames.at(-1)!
 assert.ok(Math.abs(p.center[1]+3.905)<.03&&Math.abs(p.center[0]-1.5)<.01)
 assert.ok(Math.abs(p.angle-.3)<.01)
 const rest=await solve({...fixture,body:{center:[0,1,0],size:[1,1,1]},gravity:[0,-9.81,0],obstacles:[{center:[0,-.5,0],size:[4,1,4]}]})
 assert.ok(Math.abs(rest.frames.at(-1)!.center[1]-.5)<.01)
 assert.deepEqual(reactions(100,2,.5),{left:75,right:25,outside:false})
 assert.ok(reactions(100,2,3).outside)
 assert.throws(()=>simulate(fixture,AbortSignal.abort()),/abort/i)
 await assert.rejects(solve({...fixture,massKg:0}))
})
test('hinge and loaded slider converge, stop at obstacles and repeat',async()=>{
 for(const kind of ['hinge','slide'] as const){
   const travel=kind==='hinge'?1.48:.42
   const s:Study={...fixture,gravity:[0,-9.81,0],massKg:8,seconds:1.6,joint:{kind,anchor:[0,1,0],travel}}
   const result=await solve(s)
   const metric=(r:typeof result)=>kind==='hinge'?r.frames.at(-1)!.angle:r.frames.at(-1)!.center[2]
   assert.ok(Math.abs(metric(result)-travel)<.01,kind+' '+metric(result))
   assert.deepEqual(result,await solve(s))
   assert.ok(Math.abs(metric(await solve({...s,hz:240}))-metric(result))<.005)
   const blocked=await solve({...s,obstacles:[{center:[.63,1,.24],size:[.3,1,.1]}]})
   assert.ok(blocked.frames.some(f=>f.contact)&&metric(blocked)<travel*.6,kind+' '+metric(blocked))
 }
})
