<script lang="ts">
 import {mount,unmount,onDestroy} from 'svelte'
 import {hosted,session} from './access'
 import Profile from './Profile.svelte'
 import type {Panel} from '../sdk/studio'
 import {entryLoader} from './entry-loader'
 import type {Suite} from './suite.svelte'

 let {suite}:{suite:Suite}=$props()
 type HubModule=typeof import('./Hub.svelte')
 // Only the active application receives host account controls.
 $effect(()=>{
  if(!hosted)return
  const target=suite.panels.get(suite.active)?.querySelector<HTMLElement>('[data-km-toolbar]')
  if(!target)return
  const profile=mount(Profile,{target})
  return ()=>{void unmount(profile)}
 })
 $effect(()=>{
  if(!hosted)return
  return session.subscribe(state=>{
   if(state?.provider&&!state.blocked)return
   for(const {studio} of suite.sessions.values()){
    if(studio.recovery?.active){studio.recovery.stop();suite.version++}
   }
  })
 })
 const backup=import.meta.glob<HubModule>('./Hub.svelte',{query:'?retry'})
 const load=entryLoader(()=>import('./Hub.svelte'),backup['./Hub.svelte'])
 const lifetime=new AbortController()
 let hub=$state.raw<HubModule>()
 let pending=$state(false),failed=$state(false)
 onDestroy(()=>lifetime.abort())
 async function open(){
  pending=true
  failed=false
  try{hub=await load(lifetime.signal)}
  catch{if(!lifetime.signal.aborted)failed=true}
  finally{pending=false}
 }
 // Retain the panel after first use to preserve docking and view preferences.
 $effect(()=>{
  if(!suite.page){failed=false;return}
  if(!hub&&!pending&&!failed)void open()
 })
 function modified(e:KeyboardEvent){
  return (e.ctrlKey||e.metaKey)&&e.shiftKey&&!e.altKey&&!document.querySelector('dialog[open]')&&!(e.target instanceof HTMLInputElement)
 }
 function shortcut(e:KeyboardEvent){
  if(hub||e.defaultPrevented||e.repeat||e.isComposing)return
  if(e.key==='Escape'&&suite.page){suite.open();return}
  if(!modified(e))return
  const page=({k:'Apps',i:'Inputs',l:'Library'} as Record<string,Panel>)[e.key.toLowerCase()]
  if(page){e.preventDefault();suite.open(page)}
 }
</script>
<svelte:window onkeydowncapture={shortcut}/>
{#if hub}
 <hub.default {suite}/>
{:else if failed&&suite.page}
 <div role="alert">Workspace panel unavailable. Check the connection.
  <button onclick={open}>Retry</button><button onclick={()=>suite.open()}>Close</button>
 </div>
{:else if suite.busy||suite.page}
 <div role="status">Opening workspace…</div>
{/if}
<style>
 div{position:fixed;inset:45% auto auto 50%;transform:translateX(-50%);z-index:160;padding:12px 20px;background:#fafafa;color:#191b1e;border:1px solid #ddd;border-radius:14px;font:14px system-ui;box-shadow:0 16px 80px #0003}
 button{font:inherit;margin:5px;padding:8px 12px;cursor:pointer}
</style>
