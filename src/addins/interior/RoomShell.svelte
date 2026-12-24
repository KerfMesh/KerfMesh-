<script lang="ts">
 import {onDestroy} from 'svelte'
 import type {Design} from './design'
 import type {DraftRoom} from './reconstruct'
 import {roomShell} from './room-shell'
 let {doc,accept}:{doc:Design;accept:(layout:DraftRoom)=>void}=$props()
 let picker=$state<HTMLInputElement>()!,error=$state(''),token=0
 let pending=$state.raw<ReturnType<typeof roomShell>>()
 onDestroy(()=>{token++})
 async function load(){
  const file=picker.files?.[0],i=++token
  picker.value='';pending=undefined;error=''
  if(!file)return
  try{
   if(file.size>20000)throw Error('Room file exceeds 20 KB.')
   const text=await file.text()
   if(i===token)pending=roomShell(doc,text)
  }catch{if(i===token)error='Choose a compatible .kmspace room with valid dimensions and openings, up to 20 KB.'}
 }
 function apply(){
  try{if(pending)accept(pending.layout)}
  catch(e){error=(e as Error).message}
 }
</script>
<input hidden type="file" accept=".kmspace" bind:this={picker} onchange={load}/>
<button class="pick" onclick={()=>picker.click()}>Import room shell (.kmspace)</button>
{#if pending}
 {const r=$derived(pending.source)}
 <div class="review">
  <strong>{r.plan.shape} · {r.plan.width} × {r.plan.depth} × {r.plan.height} m</strong>
  <p>{r.id.slice(0,8)} · revision {r.revision} · {r.openings?.length??'Unknown'} openings</p>
  <p>Replace the current layout with an empty room. {r.obstacles.length} obstacle bounds are omitted. Openings are treated as existing. Rates stay unchanged. Undo restores the previous layout.</p>
  <button onclick={apply}>Use empty room</button>
  <button onclick={()=>pending=undefined}>Cancel import</button>
 </div>
{/if}
{#if error}<p role="alert">{error}</p>{/if}
<style>
 button{border:1px solid #ccc;min-height:44px;padding:8px 12px;justify-content:center;cursor:pointer;color:#202022;background:white;border-radius:7px}
 .pick{width:100%;margin:8px 0}.review{background:#f3f4f5;padding:12px;border-radius:10px}
 p{font:14px/1.5 system-ui;color:#474749}p[role=alert]{color:#963718}
</style>
