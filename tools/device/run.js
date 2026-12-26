import {renderer,drawAssembly,hidden,layered} from './render'
import {releaseCheck} from './release'
import {stats} from './metrics'

function read(triangles,signal,start){
 signal.throwIfAborted()
 const worker=new Worker(new URL('./reader.js',import.meta.url),{type:'module'})
 return new Promise((resolve,reject)=>{
  const stop=()=>reject(signal.reason)
  const timer=setTimeout(()=>reject(Error('Import timeout')),60000)
  signal.addEventListener('abort',stop,{once:true})
  worker.onmessage=({data})=>resolve(data)
  worker.onerror=()=>reject(Error('Import worker unavailable'))
  worker.done=()=>{clearTimeout(timer);signal.removeEventListener("abort",stop)}
  worker.postMessage(triangles)
  start?.()
 }).finally(()=>{worker.terminate();worker.done()})
}

async function cancelTrial(){
 const task=new AbortController()
 const t=performance.now()
 try{await read(100000,task.signal,()=>task.abort())}
 catch(e){if(e.name==='AbortError')return performance.now()-t;throw e}
 throw Error('Cancelled worker completed unexpectedly')
}
const heap=()=>performance.memory?.usedJSHeapSize??null
const memory=r=>({jsHeap:heap(),geometries:r.gpu?.info.memory.geometries??null,textures:r.gpu?.info.memory.textures??null})
// A throttled background tab must never produce an apparent frame rate.
function nextFrame(signal){
 signal.throwIfAborted()
 return new Promise((resolve,reject)=>{
  const stop=()=>{cleanup();reject(signal.reason)}
  const done=value=>{cleanup();resolve(value)}
  const request=requestAnimationFrame(()=>done(performance.now()))
  const timer=setTimeout(()=>done(null),400)
  function cleanup(){
   clearTimeout(timer)
   cancelAnimationFrame(request)
   signal.removeEventListener('abort',stop)
  }
  signal.addEventListener('abort',stop,{once:true})
 })
}
async function importParts(triangles,signal){
 const data=await read(triangles,signal)
 if(data.error)throw Error(data.error)
 if(data.parts.length!==500||data.parts.reduce((n,p)=>n+p.positions.length/9,0)!==triangles)
  throw Error('Unexpected geometry count')
 return data
}
async function trial(r,triangles,signal,first){
 const before=memory(r),start=performance.now()
 const data=await importParts(triangles,signal)
 const imported=performance.now()
 const display=await drawAssembly(r,data.parts,signal)
 try{
  signal.throwIfAborted()
  display.frame(0)
  const firstMs=performance.now()-start
  const calls=r.counter()
  const samples=[before.jsHeap,heap()]
  const compare=first&&r.gpu?display.compare():null
  const times=[],intervals=[]
  let previous=await nextFrame(signal)
  const firstCallbackMs=previous===null||compare?null:previous-start
  for(let i=1;i<=20;i++){
   if(previous===null)await new Promise(resolve=>setTimeout(resolve,0))
   signal.throwIfAborted()
   const t=performance.now()
   display.frame(i)
   times.push(performance.now()-t)
   samples.push(heap())
   if(previous!==null){
    const current=await nextFrame(signal)
    if(current!==null)intervals.push(current-previous)
    previous=current
   }
  }
  return {before,workerJsHeap:data.workerJsHeap,sourceBytes:data.bytes,positionBytes:triangles*36,loadMs:imported-start,firstMs,
   render:stats(times),firstCallbackMs,interval:intervals.length===20?stats(intervals):null,calls,compare,peakSampledJsHeap:samples.every(Number.isFinite)?Math.max(...samples):null,
   during:memory(r),picks:first?layered(r):undefined,hidden:first?hidden(r,data.parts[0]):undefined}
 }finally{display.close()}
}
export async function run(canvas,triangles,signal,status,repeat=false){
 if(triangles===10000000){
  const t=performance.now(),result=await read(triangles,signal)
  if(!/one million triangles/i.test(result.error))throw Error(result.error??'Stress limit was not enforced')
  return {triangles,rejection:result.error,elapsedMs:performance.now()-t}
 }
 const r=renderer(canvas)
 try{
  if(repeat){
   const load=async()=>drawAssembly(r,(await importParts(triangles,signal)).parts,signal)
   const release=await releaseCheck(signal,load,()=>memory(r),nextFrame,
    i=>status((i?'Release '+i+' of 10':'Warming up')+' · '+r.backend))
   return {triangles,parts:500,backend:r.backend,release}
  }
  const report={triangles,parts:500,backend:r.backend,submissionOnly:!!r.gpu,passes:[]}
  report.cancelMs=await cancelTrial()
  for(let i=0;i<2;i++){
   status((i?'Repeat':'First')+' import · '+r.backend)
   const pass=await trial(r,triangles,signal,i===0)
   pass.afterRelease=memory(r)
   report.passes.push(pass)
  }
  return report
 }finally{
  try{
   if(r.gpu&&canvas.isConnected){
    const copy=canvas.cloneNode()
    copy.getContext('2d')?.drawImage(canvas,0,0)
    canvas.replaceWith(copy)
   }
  }finally{r.close()}
 }
}
