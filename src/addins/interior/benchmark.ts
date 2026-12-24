import {FrameTimes} from '../../sdk/performance-window'
import {sample} from './design'
import {compose} from './scene'
import {home,type Render} from './view'

const create=()=>new Worker(new URL('./render.worker.ts',import.meta.url),{type:'module'})
const warmup=2,moving=24,settled=4
export const totalFrames=warmup+moving+settled
function fixture(){
 const design=sample()
 const shapes=compose(design)
 return (revision:number):Render=>{
  const fast=revision<warmup+moving
  const angle=fast?.18+Math.max(0,revision-warmup)*.045:.51
  return {camera:{...home(),angle},room:design.room,shapes,revision,fast,night:false,
   width:fast?512:960,height:fast?320:600}
 }
}
function check(frame:Render,r:{w:number;h:number;revision:number;pixels:Uint8ClampedArray}){
 if(r.revision!==frame.revision||r.w!==frame.width||r.h!==frame.height||r.pixels?.length!==4*r.w*r.h)
  throw Error('Unexpected benchmark frame.')
}
function results(firstMs:number,fast:FrameTimes,full:FrameTimes){
 return {version:1,fixture:'interior-daylight-v1',metric:'worker round trip in ms, excluding canvas presentation',
  firstMs:Math.round(firstMs),warmup,moving:{width:512,height:320,...fast.summary()},
  settled:{width:960,height:600,...full.summary()}}
}
// Isolate the fixed sample from the current room, camera, picking and frame history.
export async function benchmark(signal:AbortSignal,progress:(n:number)=>void,spawn=create,clock=()=>performance.now()){
 signal.throwIfAborted()
 const frame=fixture(),fast=new FrameTimes(),full=new FrameTimes()
 const started=clock(),worker=spawn()
 let i=0,sent=started,first=0
 let timer:ReturnType<typeof setTimeout>|undefined
 const listeners=new AbortController()
 try{
  return await new Promise<ReturnType<typeof results>>((resolve,reject)=>{
   const fail=()=>reject(Error('Benchmark interrupted. Close other tasks and retry.'))
   signal.addEventListener('abort',()=>reject(signal.reason),{once:true,signal:listeners.signal})
   worker.onerror=worker.onmessageerror=fail
   let request=frame(0)
   function send(){
    clearTimeout(timer)
    timer=setTimeout(fail,15000)
    sent=clock()
    worker.postMessage(request)
   }
   worker.onmessage=({data})=>{
    try{
     const now=clock()
     check(request,data)
     if(!i)first=now-started
     if(i>=warmup)(request.fast?fast:full).record(now-sent)
     progress(++i)
     if(signal.aborted)return
     if(i===totalFrames){resolve(results(first,fast,full));return}
     request=frame(i)
     send()
    }catch(e){reject(e)}
   }
   send()
  })
 }finally{
  clearTimeout(timer);listeners.abort();worker.terminate()
 }
}
