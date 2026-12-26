import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3 as V} from 'three'
import {actuate,fitPlate,type Tripod,type Strokes} from '../src/sdk/linkage/actuators'
import {point,rotate} from '../src/sdk/linkage/constraints'
import {strokeTargets,strokeValues,strokeFields} from '../src/sdk/assembly-motion'

const centre=new V(.23,-.1,.41)
const basis=[new V(1,0,0),new V(0,1,0),new V(0,0,1)]
const rig:Tripod={centre,plate:[9],legs:basis.map((u,i)=>{
 const axis=basis[(i+1)%3],eye=centre.clone().addScaledVector(u,.1)
 return {rod:i,body:i+3,yoke:i+6,foot:eye.clone().addScaledVector(axis,-.2),eye,u,base:u,v:basis[(i+2)%3]}
})}
test('recover a prescribed spatial rotation from three lengths and keep each pin seated',()=>{
 const before=JSON.stringify(rig)
 const target=rotate({p:centre,d:new V(1,-2,3).normalize()},.035)
 const lengths=rig.legs.map(l=>point(target,l.eye).distanceTo(l.foot)-.2)
 const {move,placements,residual}=actuate(rig,[lengths[0],lengths[1],lengths[2]])
 assert.ok(residual<1e-9)
 assert.ok(point(move,centre).distanceTo(centre)<1e-10)
 const matrices=new Map(placements.map(x=>[x.id,x.move]))
 assert.equal(matrices.size,10)
 for(const l of rig.legs){
  const body=matrices.get(l.body)!,yoke=matrices.get(l.yoke)!,rod=matrices.get(l.rod)!
  assert.ok(point(rod,l.eye).distanceTo(point(target,l.eye))<1e-9)
  assert.ok(point(body,l.foot).distanceTo(l.foot)<1e-10)
  assert.ok(point(yoke,l.foot).distanceTo(l.foot)<1e-10)
  assert.ok(l.v.clone().transformDirection(body).distanceTo(l.v.clone().transformDirection(yoke))<1e-9)
 }
 assert.equal(JSON.stringify(rig),before)
})
test('singular or invalid inputs fail before a path is published',()=>{
 const singular={...rig,legs:rig.legs.map(()=>rig.legs[0])}
 assert.throws(()=>fitPlate(singular,[0,0,0]),/singular/)
 for(const n of [NaN,Infinity,.00501,-.006])assert.throws(()=>fitPlate(rig,[0,n,0]),/±5/)
 const strokes:Strokes=[.003,-.002,.002]
 assert.deepEqual(strokeTargets(strokeValues(strokes)),strokes)
 assert.deepEqual(strokeFields([5,8,9]).map(x=>x.target),['rod-5','rod-8','rod-9'])
})
test('stroke requests reuse only one live worker and do not resend CAD on edits',async()=>{
 const {adjustMotion,solveMotion}=await import('../src/sdk/assembly-motion')
 const controller=new AbortController(),signal=controller.signal
 const calls:object[]=[]
 let terminated=false
 class MockWorker{
  onmessage!: (e:{data:object})=>void
  postMessage(payload:object){
   calls.push(payload)
   const data=calls.length===2?{error:'bad stroke'}:{study:{controls:{},cycle:true}}
   queueMicrotask(()=>this.onmessage({data}))
  }
  terminate(){terminated=true}
 }
 const original=globalThis.Worker
 try{
  globalThis.Worker=MockWorker as unknown as typeof Worker
  const strokes:Strokes=[.001,0,0]
  await solveMotion([],0,signal,()=>{})
  const pending=adjustMotion(signal,strokes)!
  assert.throws(()=>adjustMotion(signal,strokes),/Wait/)
  await assert.rejects(pending,/bad stroke/)
  assert.equal(terminated,false)
  const replacement=await adjustMotion(signal,strokes)
  assert.ok(replacement?.cycle)
  assert.deepEqual(calls.slice(1),[{strokes},{strokes}])
  assert.equal(adjustMotion(new AbortController().signal,strokes),undefined)
  controller.abort()
  assert.equal(terminated,true)
  assert.throws(()=>adjustMotion(signal,strokes),/abort/i)
 }finally{
  controller.abort()
  globalThis.Worker=original
 }
})
