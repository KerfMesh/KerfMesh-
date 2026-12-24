import test from 'node:test'
import assert from 'node:assert/strict'
import {DepthMonitor} from '../src/sdk/scan-health'
import {trackDepth,type DepthReport} from '../src/sdk/depth'
import {errorSummary,type Reference,type CaptureTrial} from '../src/sdk/scan-accuracy'
import type {Survey} from '../src/sdk/survey'

function survey(frames:number):Survey{
 return {frames,walls:4,floor:true,ceiling:true,room:{width:5.183,depth:4.271,height:2.857,objects:[]},
  coverage:[{face:'Back',coverage:.874},{face:'Front',coverage:.73},{face:'Left',coverage:.68},{face:'Right',coverage:.451}]}
}
test('scan health counts pause episodes, tracks the last 120 reports and omits raw observations',()=>{
 const m=new DepthMonitor()
 m.pause();m.pause()
 let health=m.record({...survey(6),room:undefined},125)
 assert.equal(health.firstReadyFrame,null)
 for(let i=2;i<=200;i++){
  if(i===3)m.pause()
  health=m.record(survey(i*6),i)
 }
 assert.deepEqual(health.workerMs,{count:120,median:140,p95:194})
 assert.equal(health.firstReadyFrame,12)
 assert.equal(health.minCoveragePercent,45)
 assert.equal(health.reportsOverInterval,75)
 assert.equal(health.pauses,2)
 assert.doesNotMatch(JSON.stringify(health),/5.183|4.271|2.857|room|objects|Back|guidance|width|height|images/)
 assert.throws(()=>m.record(survey(42),NaN))
})
test('errors-only export keeps mm statistics and omits sizes, identities, timestamps and percentages',()=>{
 const r:Reference={width:5.183,depth:4.271,height:2.857,source:'Laser',uncertaintyMm:2}
 const rows:CaptureTrial[]=[.012,-.006].map((delta,i)=>({swap:false,reading:{...r,width:r.width+delta,source:'Tracked AR',at:1712345678900+i}}))
 Object.assign(rows[0].reading,{name:'Private',image:'JPEG',position:[1,2,3]})
 const output=errorSummary(r,rows)
 assert.deepEqual(output.axes[0],{axis:'width',maximumMm:12,biasMm:3,meanAbsoluteMm:9,deviationMm:12.7,changeMm:-18})
 assert.doesNotMatch(JSON.stringify(output),/5183|4271|2857|5\.183|4\.271|2\.857|171234|JPEG|Private|position|[Pp]ercent/)
 assert.equal(errorSummary(r,[rows[0]]).axes[0].changeMm,null)
 assert.throws(()=>errorSummary(r,[rows[0],rows[0]]),/Duplicate/)
})
test('an aborted depth request never starts the provider',async()=>{
 const ac=new AbortController()
 ac.abort()
 await assert.rejects(trackDepth(async()=>assert.fail(),{} as HTMLElement,ac.signal,()=>{},()=>{}),{name:'AbortError'})
})
test('simulated XR worker times out, ignores stale frames, and releases resources',async t=>{
 const ac=new AbortController(),stats:DepthReport[]=[],seen:(Survey|undefined)[]=[]
 let tick:(time:number,frame:XRFrame)=>void=()=>assert.fail()
 let terminated=0,ended=0,frames=0
 const session=Object.assign(new EventTarget(),{
  domOverlayState:{},depthUsage:'cpu-optimized',updateRenderState(){},
  requestReferenceSpace:async()=>new EventTarget(),
  requestAnimationFrame:(f:typeof tick)=>{tick=f},
  end:async()=>{ended++;session.dispatchEvent(new Event('end'))}
 })
 const request=async()=>session as unknown as XRSession
 const gl={bindFramebuffer(){},clearColor(){},clear(){}}
 const matrix=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
 const frame={getViewerPose:()=>({views:[{projectionMatrix:matrix,transform:{matrix}}]}),
  getDepthInformation:()=>({getDepthInMeters:()=>2})} as unknown as XRFrame
 class MockWorker{
  onmessage!:(message:{data:Survey|null})=>void
  postMessage(){
   frames++
   if(frames===25)return
   this.onmessage({data:frames%6?null:survey(frames===6?3:frames)})
  }
  terminate(){terminated++}
 }
 for(const [key,value] of Object.entries({Worker:MockWorker,XRWebGLLayer:class{},document:{createElement:()=>({getContext:()=>gl})}})){
  const old=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value,configurable:true})
  t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else Reflect.deleteProperty(globalThis,key)})
 }
 t.mock.timers.enable({apis:['setTimeout']})
 const run=trackDepth(request,{} as HTMLElement,ac.signal,s=>seen.push(s),()=>{},r=>stats.push(r))
 await new Promise<void>(resolve=>setImmediate(resolve))
 for(let i=0;i<25;i++)tick(i*125,frame)
 assert.equal(seen[0],undefined)
 assert.deepEqual(stats.map(r=>r.firstReadyFrame),[null,null,24])
 assert.ok(seen.at(-1)?.room)
 t.mock.timers.tick(3500)
 assert.equal(seen.at(-1),undefined)
 const rejection=assert.rejects(run,/interrupted/)
 t.mock.timers.tick(1500)
 await rejection
 assert.equal(terminated,1);assert.equal(ended,1)
 tick(5000,frame);assert.equal(frames,25)
})
