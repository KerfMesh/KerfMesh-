<script lang="ts">
 import {onMount} from 'svelte'
 import type {FrameTimes} from '../../sdk/performance-window'
 let {times}:{times:{moving:FrameTimes;settled:FrameTimes}}=$props()
 const report=()=>[times.moving.summary(),times.settled.summary()]
 let rows=$state.raw<ReturnType<typeof report>>([])
 onMount(()=>{
  rows=report()
  const timer=setInterval(()=>rows=report(),800)
  return ()=>clearInterval(timer)
 })
</script>
<div class="metrics">
 {#each rows as row,i}
  <p><b>{i?'Settled':'Moving'} · {row.count}</b><br/>{row.count?row.median+' ms median · '+row.p95+' ms p95':'No frames yet'}</p>
 {/each}
 <small>Dispatch to canvas · Last 120 frames per mode</small>
 <button onclick={()=>{times.moving.reset();times.settled.reset();rows=report()}}>Reset measurements</button>
</div>
<style>
 .metrics{position:absolute;top:72px;left:14px;z-index:4;background:#fff;color:#202020;width:216px;box-shadow:0 3px 20px #0002;padding:12px;border-radius:8px;font-size:14px}
 p{margin:0 0 10px}
 .metrics button{margin-top:6px;border:1px solid #ccc;width:100%}
</style>
