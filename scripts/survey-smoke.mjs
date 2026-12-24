// After npm run build, run node --import tsx scripts/survey-smoke.mjs.
// Exercise the emitted worker, including packet transfer and the sixth-frame cadence.
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {once} from 'node:events'
import {Worker} from 'node:worker_threads'
import {roomCloud} from '../tests/fixtures/scan74.ts'

const assets=new URL('../hosted/assets/',import.meta.url)
const matches=readdirSync(assets).filter(file=>/^survey\.worker-.*\.js$/.test(file))
assert.equal(matches.length,1)
const url=new URL(matches[0],assets)
const bridge=`
 import {parentPort,workerData} from 'node:worker_threads'
 globalThis.self={postMessage:value=>parentPort.postMessage(value)}
 await import(workerData)
 parentPort.on('message',data=>self.onmessage({data}))
`
async function sweep(points){
 const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(bridge)),{
  workerData:url.href,execArgv:[]
 })
 try{
  const deadline=AbortSignal.timeout(15000)
  let frames=0,latest
  // Twelve packets per pass, including each point once.
  const step=Math.ceil(points.length/12)
  for(let pass=0;pass<3;pass++)for(let i=0;i<points.length;i+=step){
   const packet=Float32Array.from(points.slice(i,i+step).flat())
   const result=once(worker,'message',{signal:deadline})
   worker.postMessage(packet,[packet.buffer])
   assert.equal(packet.byteLength,0)
   const [report]=await result
   if(++frames%6===0){
    assert.equal(report.frames,frames)
    latest=report
   }else assert.equal(report,null)
  }
  assert.equal(frames,36)
  return latest
 }finally{await worker.terminate()}
}
const complete=await sweep(roomCloud())
const {width,depth,height,review}=complete.room
assert.deepEqual([width,depth,height],[5,4,2.8])
assert.deepEqual(review.flatMap(w=>w.hints.map(h=>h.face)),['Back','Left'])
const missing=await sweep(roomCloud('missing').filter(p=>p[1]<1.39))
assert.equal(missing.ceiling,false)
assert.equal(missing.room,undefined)
console.log(matches[0],'passed complete and missing-ceiling sweeps')
