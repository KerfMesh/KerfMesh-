<script lang="ts">
 import {onDestroy} from 'svelte'
 import {requestSave,type Studio,type Provider,type Catalog} from '../sdk/studio'
 let {host,catalog,provider,changed}:{host:Studio;catalog:Catalog;provider:Provider;changed:()=>void}=$props()
 let input:HTMLInputElement
 let pending=$state(false),message=$state(''),review=$state.raw<{count:number;updates?:string[];apply():void}>()
 let alive=true
 onDestroy(()=>alive=false)
 const active=()=>alive&&catalog.transferable().includes(provider)
 async function run(file?:File){
  if(!active()||pending)return
  message='';review=undefined;pending=true
  try{
   if(file&&file.size>55000)throw Error('Use a backup up to 55 KB.')
   const api=await provider.transfer!()
   if(!active())return
   if(file){
    const text=await file.text()
    if(!active())return
    review=api.review(text)
    if(!review.count)message='No new presets in this file.'
   }else{
    const url=URL.createObjectURL(new Blob([api.backup()],{type:'application/json'}))
    const link=document.createElement('a')
    link.href=url;link.download='My-components.kmlib';link.click()
    setTimeout(()=>URL.revokeObjectURL(url),5000)
   }
  }catch(e){message=e instanceof SyntaxError?'Invalid backup file.':(e as Error).message}
  finally{pending=false;if(active())changed()}
 }
 function merge(){
  if(!review||!active())return
  try{review.apply();message='Applied '+review.count+' preset changes.'}
  catch(e){message=(e as Error).message}
  finally{review=undefined;changed()}
 }
</script>
<details>
 <summary>Manage presets · {provider.id}</summary>
 <p>Transfer saved presets only. Backups exclude placements, measurements and prices. Newer versions replace library definitions after review. Existing projects keep their pinned versions. Back up your local library first.</p>
 <input type="file" hidden accept=".kmlib,.json" bind:this={input} onchange={()=>{
  const file=input.files?.[0];input.value='';if(file)void run(file)
 }}/>
 <button disabled={pending} onclick={()=>requestSave(host,()=>void run())}>Back up presets</button>
 <button disabled={pending} onclick={()=>input.click()}>Review backup</button>
 {#if review?.count}
  {#each review.updates??[] as change}<p>{change}</p>{/each}
  <button onclick={()=>requestSave(host,merge)}>{review.updates?.length?'Apply':'Add'} {review.count} presets</button><button onclick={()=>review=undefined}>Cancel</button>
 {/if}
 {#if pending||message}<p role="status">{pending?'Reading library…':message}</p>{/if}
</details>
<style>
 details{display:block;position:static;height:auto;width:auto;margin:12px 0;background:white;border:1px solid #ddd;border-radius:8px;padding:12px;font:14px/1.4 system-ui}
 button{cursor:pointer;border-radius:6px;border:1px solid #ccc;background:#fff;color:#222;padding:9px 8px;margin-top:5px;font:inherit}
 summary{cursor:pointer;font-weight:600}
</style>
