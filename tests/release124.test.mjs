import test from 'node:test'
import assert from 'node:assert/strict'
import {releaseCheck,describeRelease} from '../tools/device/release.js'

test('one warmup and ten independent releases, including increased GPU counters',async()=>{
 let live=0,retained=0
 const progress=[]
 const sample=()=>({jsHeap:live?400:100+retained,geometries:live*2+retained,textures:0})
 const load=async()=>{live++;return {frame(i){if(i===4)retained++},close(){live--}}}
 const data=await releaseCheck(new AbortController().signal,load,sample,async()=>assert.equal(live,0),i=>progress.push(i))
 assert.equal(data.cycles.length,10)
 assert.equal(progress.length,11)
 assert.equal(data.deltaBytes,1)
 assert.equal(data.retained,1)
 assert.equal(data.cycles[0].during.geometries,2)
 assert.match(describeRelease(data),/rose after 1 of 10/)
})
test('unavailable counters stay unknown on software backends',async()=>{
 const sample=()=>({jsHeap:null,geometries:null,textures:null})
 const data=await releaseCheck(new AbortController().signal,async()=>({frame(){},close(){}}),sample,async()=>{},()=>{})
 assert.equal(data.retained,null)
 assert.equal(data.deltaBytes,null)
 assert.match(describeRelease(data),/GPU counters unavailable.*JS heap unavailable/)
})
test('cancellation and failed draw release the active assembly and stop the loop',async()=>{
 for(const abort of [true,false]){
  const ctl=new AbortController()
  let closed=0
  const load=async()=>{
   if(abort)ctl.abort()
   return {frame(){throw Error('draw failed')},close(){closed++}}
  }
  await assert.rejects(releaseCheck(ctl.signal,load,()=>({}),async()=>{},()=>{}),abort?{name:'AbortError'}:/draw failed/)
  assert.equal(closed,1)
 }
})
