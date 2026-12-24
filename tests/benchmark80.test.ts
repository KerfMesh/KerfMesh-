import test from 'node:test'
import assert from 'node:assert/strict'
import {benchmark,totalFrames} from '../src/addins/interior/benchmark'
import type {Render} from '../src/addins/interior/view'
function harness(stale=false){
 const messages:Render[]=[]
 let stopped=0,time=0
 const worker={
  terminate(){stopped++},
  postMessage(m:Render){
   messages.push(m)
   time+=m.fast?18:64
   const data={revision:stale?-1:m.revision,w:m.width,h:m.height,pixels:new Uint8ClampedArray(4*m.width*m.height)}
   queueMicrotask(()=>worker.onmessage!({data} as MessageEvent))
  }
 } as unknown as Worker
 return {spawn:()=>worker,clock:()=>time,stopped:()=>stopped,messages}
}
test('benchmark excludes two warmup frames, uses fixed sizes, and exports no design data',async()=>{
 const h=harness(),counts:number[]=[]
 const r=await benchmark(new AbortController().signal,i=>counts.push(i),h.spawn,h.clock)
 assert.equal(counts.length,totalFrames)
 assert.deepEqual(r.moving,{count:24,width:512,height:320,median:18,p95:18})
 assert.deepEqual(r.settled,{count:4,width:960,height:600,median:64,p95:64})
 assert.equal(r.firstMs,18)
 assert.equal(new Set(h.messages.filter(m=>m.fast).map(m=>m.camera.angle)).size,24)
 assert.equal(h.stopped(),1)
 assert.doesNotMatch(JSON.stringify(r),/parts|prices|observations|pixels|userAgent/)
})
test('abort and stale replies stop the worker with no further requests',async()=>{
 const ac=new AbortController(),a=harness(),b=harness(true)
 await assert.rejects(benchmark(ac.signal,()=>ac.abort(),a.spawn,a.clock),{name:'AbortError'})
 await assert.rejects(benchmark(ac.signal,()=>{},a.spawn,a.clock),{name:'AbortError'})
 await assert.rejects(benchmark(new AbortController().signal,()=>{},b.spawn,b.clock),/Unexpected/)
 for(const h of [a,b]){assert.equal(h.stopped(),1);assert.equal(h.messages.length,1)}
})
