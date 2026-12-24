<script lang="ts">
 import {download} from './format'
 import {benchmark,totalFrames} from './benchmark'
 import {onMount} from 'svelte'
 import type {FrameTimes} from '../../sdk/performance-window'
 let {times}:{times:{moving:FrameTimes;settled:FrameTimes}}=$props()
 const report=()=>[times.moving.summary(),times.settled.summary()]
 let rows=$state.raw<ReturnType<typeof report>>([])
 let result=$state.raw<Awaited<ReturnType<typeof benchmark>>>(),completed=$state(0)
 let job=$state.raw<AbortController>(),error=$state('')
 function cancel(){job?.abort();job=undefined}
 async function start(){
  if(job)return
  const ctl=job=new AbortController()
  result=undefined;error='';completed=0
  try{
   const report=await benchmark(ctl.signal,n=>completed=n)
   if(!ctl.signal.aborted)result=report
  }catch{if(!ctl.signal.aborted)error='Test interrupted. Please retry.'}
  finally{if(job===ctl)job=undefined}
 }
 onMount(()=>{
  const hide=()=>{if(document.hidden)cancel()}
  document.addEventListener('visibilitychange',hide)
  rows=report()
  const timer=setInterval(()=>rows=report(),800)
  return ()=>{clearInterval(timer);cancel();document.removeEventListener('visibilitychange',hide)}
 })
</script>
<div class="metrics">
 {#each rows as row,i}
  <p><b>{i?'Settled':'Moving'} · {row.count}</b><br/>{row.count?row.median+' ms median · '+row.p95+' ms p95':'No frames yet'}</p>
 {/each}
 <small>Dispatch to canvas · Last 120 frames per mode</small>
 <button onclick={()=>download('Room-performance.json',JSON.stringify({
  version:1,metric:'dispatch-to-canvas-ms',viewport:[innerWidth,innerHeight],pixelRatio:devicePixelRatio,
  moving:rows[0],settled:rows[1],heapBytes:(performance as Performance&{memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize??null
 },null,2))}>Export frame report</button>
 <button onclick={()=>{times.moving.reset();times.settled.reset();rows=report()}}>Reset measurements</button>
 <hr/>
 <b>Device benchmark</b>
 <p>Fixed sample · 24 moving and 4 settled frames. Excludes canvas display.</p>
 {#if job}
  <progress value={completed} max={totalFrames} aria-label="Benchmark frames"></progress>
  <button onclick={cancel}>Cancel benchmark</button>
 {:else}
  <button onclick={start}>Run benchmark</button>
 {/if}
 {#if error}<p role="alert">{error}</p>{/if}
 {#if result}
  <p role="status">First frame {result.firstMs} ms<br/>Median / p95 in ms<br/>Moving {result.moving.median} / {result.moving.p95}<br/>Settled {result.settled.median} / {result.settled.p95}</p>
  <button onclick={()=>download('Room-benchmark.json',JSON.stringify(result,null,2))}>Export benchmark</button>
 {/if}
</div>
<style>
 .metrics{position:absolute;top:64px;max-height:calc(100% - 74px);overflow:auto;left:14px;z-index:4;background:#fff;color:#202020;width:min(250px,92%);box-shadow:0 3px 20px #0002;padding:12px;border-radius:8px;font-size:14px}
 p{margin:0 0 10px}
 .metrics button{margin-top:6px;border:1px solid #ccc;width:100%}
</style>
