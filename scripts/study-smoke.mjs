// After npm run build, run node --import tsx scripts/study-smoke.mjs.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readdirSync} from 'node:fs'
import {Worker} from 'node:worker_threads'
import {solve,spec as beam} from '../src/addins/beam/model.ts'
import {build,spec as cabinet} from '../src/addins/cabinet/model.ts'
import {openStudy} from '../src/sdk/studies.ts'

const assets=new URL('../hosted/assets/',import.meta.url)
const bridge=`
 import {parentPort,workerData} from 'node:worker_threads'
 globalThis.self={postMessage:value=>parentPort.postMessage(value)}
 await import(workerData)
 parentPort.on('message',data=>self.onmessage({data}))
`
async function exercise(name,request,invalid){
 const matches=readdirSync(assets).filter(file=>file.startsWith(name+'.worker-')&&file.endsWith('.js'))
 assert.equal(matches.length,1)
 const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(bridge)),{
  workerData:new URL(matches[0],assets).href,execArgv:[]
 })
 async function send(packet){
  const receipt=once(worker,'message',{signal:AbortSignal.timeout(15000)})
  worker.postMessage(packet)
  return (await receipt)[0]
 }
 try{
  assert.ok((await send(invalid)).error)
  const {result}=await send(request)
  assert.ok(result)
  return result
 }finally{await worker.terminate()}
}
const {input}=solve({id:'fixture',values:beam.presets['Third points']})
const job={revision:55,refine:true,member:input}
const report=await exercise('beam',job,{...job,revision:-1})
assert.equal(report.revision,55)
assert.equal(report.transient.cases.length,2)
assert.equal(report.transient.cases[1].levels.at(-1).steps,256)
assert.equal(report.stress.document,"fixture")
assert.equal(report.stress.fibres.length,9)
assert.ok(Math.abs(report.stress.maximumPa-18e6)<1e-6)
assert.equal(report.stress.material.source,input.card.source)
assert.equal(report.refinement.levels.length,6)
assert.ok(Math.abs(report.refinement.referencePeakM*1000-15.525)<1e-8)
assert.ok(report.refinement.levels.at(-1).peakDifferenceM<1e-8)
const {v,panels}=build(openStudy(cabinet))
const offer={stockW:1830,stockH:1220,sheetPrice:1200}
const request={values:v,parts:panels.parts,offers:[offer]}
const stock=await exercise('stock',request,{...request,offers:Array(5).fill(offer)})
assert.equal(stock.current,490000)
assert.equal(stock.rows[0].totalPaise,360000)
assert.deepEqual(stock.rows[0].stock,offer)
console.log('Built beam and stock workers rejected invalid input and returned verified fixture results.')
