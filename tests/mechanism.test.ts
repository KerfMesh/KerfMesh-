import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry} from 'three'
import {mechanismPose,type LocalBody,type Mechanism} from '../src/sdk/mechanism'
import {solidClearance} from '../src/sdk/geometry/solid'
import {surfaceQuery} from '../src/sdk/geometry/clearance'
import {solve} from '../src/sdk/solve'
import {localInertia,simulate,type Study} from '../src/sdk/dynamics'
const box=(s:number)=>new Float32Array(new BoxGeometry(s,s,s).toNonIndexed().attributes.position.array)
function fixed(id:string,x=0,parent?:string):LocalBody{
 return {id,parent,originM:[x,0,0],orientation:[0,0,0,1],joint:{kind:'fixed'},positions:box(.2)}
}
function fixture():Mechanism{
 return {version:1,units:'SI',revision:3,bodies:[
  fixed('base',1),{...fixed('pin',0,'base'),joint:{kind:'revolute',axis:[0,0,1],limits:[-2,2]}},
  {...fixed('slide',2,'pin'),joint:{kind:'slide',axis:[1,0,0],limits:[0,2],drive:{from:'pin',ratio:-2/Math.PI,offset:1}}},
  fixed('end',1,'slide'),{...fixed('wall'),originM:[1,4,0]}]}
}
test('nested SI transforms compose fixed, revolute and sliding bodies with signed angular to linear ratios',()=>{
 const m=fixture(),s=mechanismPose(m,{pin:Math.PI/2},[['end','wall']])
 assert.equal(s.revision,3)
 assert.equal(s.poses[2].value,0)
 assert.ok(Math.abs(s.poses[3].world[13]-3)<1e-8)
 assert.ok(Math.abs(s.clearance[0].gapM-.8)<1e-6)
 assert.equal(s.clearance[0].relation,'separate')
 assert.equal(mechanismPose(m,{pin:-Math.PI/2}).poses[2].value,2)
 assert.throws(()=>mechanismPose(m,{pin:1.8}),/limit/)
 assert.throws(()=>mechanismPose(m,{slide:1}),/Conflicting/)
 m.bodies[0].parent='end'
 assert.throws(()=>mechanismPose(m,{}),/cycle/)
 const next=fixture()
 next.bodies[1].joint={kind:'slide',axis:[1,0,0],limits:[-1,1],drive:{from:'slide',ratio:1}}
 assert.throws(()=>mechanismPose(next,{}),/cycle/)
})
test('nested closed shells are distinguished from surface separation and open shells stay unknown',()=>{
 const run=(a:Float32Array,b:Float32Array)=>solidClearance(surfaceQuery([{id:'a',positions:a},{id:'b',positions:b}],[['a','b']]))[0]
 assert.equal(run(box(1),box(2)).relation,'first-inside-second')
 assert.equal(run(box(2),box(1)).relation,'second-inside-first')
 assert.equal(run(box(2).slice(9),box(1)).relation,'unknown')
})
const study:Study={version:1,revision:2,units:'SI',body:{center:[0,0,0],size:[2,1,3]},massKg:12,
 gravity:[0,-9.81,0],obstacles:[],seconds:1,hz:120}
test('uniform principal inertia, constrained modes, snapshot isolation and gravity convergence',async()=>{
 assert.deepEqual(localInertia(study.body,12),[10,13,5])
 const pinned=await solve({...study,mode:'fixed'})
 assert.deepEqual(pinned.frames.at(-1)!.center,[0,0,0])
 const request:Study={...study,mode:'driven',velocityMps:[2,0,0]}
 const job=solve(request);request.velocityMps![0]=8
 const driven=await job
 assert.ok(Math.abs(driven.frames.at(-1)!.center[0]-2)<1e-4)
 assert.ok(Object.isFrozen(driven.frames[2].rotation)&&Object.isFrozen(driven.frames[1].center))
 await assert.rejects(solve({...request,torque:[0,0,1]}))
 await assert.rejects(solve({...study,surface:{friction:.5,restitution:.5,source:''}}))
 const error=async(hz:60|240)=>Math.abs((await solve({...study,hz})).frames.at(-1)!.center[1]+4.905)
 assert.ok(await error(240)<await error(60))
})
test('worker cancellation, stale revisions and startup errors release resources',async t=>{
 let ended=0,send!:(msg:unknown)=>void
 class Fake {
  onmessage!:(a:unknown)=>void
  postMessage(){send=data=>this.onmessage({data})}
  terminate(){ended++}
 }
 const old=Object.getOwnPropertyDescriptor(globalThis,'Worker')
 Object.defineProperty(globalThis,'Worker',{value:Fake,configurable:true})
 t.after(()=>{if(old)Object.defineProperty(globalThis,'Worker',old);else Reflect.deleteProperty(globalThis,'Worker')})
 const ctl=new AbortController(),job=simulate(study,ctl.signal)
 ctl.abort();await assert.rejects(job,/abort/i)
 const stale=simulate(study,new AbortController().signal);send({revision:1});await assert.rejects(stale,/Stale/)
 Fake.prototype.postMessage=()=>{throw Error('blocked')}
 await assert.rejects(simulate(study,new AbortController().signal),/blocked/);assert.equal(ended,3)
})
