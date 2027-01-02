<script lang="ts">
 import {mount,unmount,onDestroy} from 'svelte'
 import {hosted,session} from './access'
 import {watchRecovery} from './recovery-watch'
 import Profile from './Profile.svelte'
 import type {Panel,AgentLoader,AgentVocabulary,Inputs} from '../sdk/studio'
 import {entryLoader} from './entry-loader'
 import type {Suite} from './suite.svelte'

 let {suite,agents}:{suite:Suite;agents:Map<string,AgentLoader>}=$props()
 type HubModule=typeof import('./Hub.svelte')
 type Assistant={panel:typeof import('./AgentPanel.svelte')['default'];profile:AgentVocabulary;inputs:Inputs;id:string;name:string}
 let assistant=$state.raw<Assistant>()
 let agentError=$state(''),opening=$state(false)
 let ask=$state<()=>Promise<void>>()
 let launcher=$state<HTMLButtonElement>()
 function dismiss(){assistant=undefined;launcher?.focus({preventScroll:true})}
 // Only the active application receives host account controls.
 $effect(()=>{
  const active=suite.sessions.get(suite.active)
  const loader=active&&agents.get(active.meta.id)
  if(!hosted&&!loader)return
  const target=suite.panels.get(suite.active)?.querySelector<HTMLElement>('[data-km-toolbar]')
  if(!target)return
  let disposed=false
  ask=loader&&active?async()=>{
   opening=true
   try{
    const [module,profile]=await Promise.all([import('./AgentPanel.svelte'),loader()])
    if(disposed||suite.page)return
    const inputs=active.studio.inputs
    if(!inputs)throw Error()
    assistant={panel:module.default,profile:profile.default,inputs,id:active.meta.id,name:active.meta.name}
   }catch{if(!disposed)agentError='Could not open the assistant. Please try again.'}
   finally{if(!disposed)opening=false}
  }:undefined
  const profile=hosted?mount(Profile,{target}):undefined
  return ()=>{disposed=true;ask=undefined;opening=false;assistant=undefined;agentError='';if(profile)void unmount(profile)}
 })
 // Wait for the selected add-in to bind a real document before opening a deep link.
 const launch=new URLSearchParams(location.search)
 let requested=launch.get('assistant')==='1'
 const bound=$derived.by(()=>{
  void suite.version
  const session=suite.sessions.get(suite.active)
  return session?.studio.inputs
 })
 const canAsk=$derived(!!bound&&bound.schema().fields.length>0&&
  (suite.active!=='kerfmesh.viewer'||bound.schema().document==='concept'))
 $effect(()=>{
  if(requested&&ask&&canAsk&&suite.active===launch.get('app')&&!suite.busy&&!suite.page){
   requested=false
   void ask()
  }
 })
 const paused=$derived.by(()=>{
  void suite.version
  return suite.sessions.get(suite.active)?.studio.recovery?.paused
 })
 $effect(()=>{
  if(suite.storage)watchRecovery(window,document,suite.storage,lifetime.signal,
   ()=>Array.from(suite.sessions.values(),s=>s.studio.recovery),()=>suite.version++)
 })
 $effect(()=>{
  if(!hosted)return
  return session.subscribe(state=>{
   if(state?.provider&&!state.blocked)return
   for(const {studio} of suite.sessions.values()){
    if(studio.recovery?.pause('Sign-in unavailable. Verify your account to retry this copy.'))suite.version++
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
{#if paused&&!suite.page&&!suite.busy&&!assistant}
 <aside role="alert"><button class="kmRecovery" onclick={()=>suite.open('Apps')}>
  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10" cy="10" r="8"/><path d="M10 5v6m0 2v2"/></svg>
  Recovery paused · Review
 </button></aside>
{/if}
{#if ask&&canAsk&&!suite.page&&!suite.busy}
 <button class="kmLaunch" aria-label="KerfMesh Assistant" title="KerfMesh Assistant" aria-haspopup="dialog"
  aria-expanded={!!assistant} bind:this={launcher} disabled={opening} onclick={ask}>
  <svg width="25" height="25" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
   <path d="M10 3.5C11.6 10.1 12.3 11 19 13c-6.7 2-7.4 2.9-9 9.5C8.4 15.9 7.7 15 1 13c6.7-2 7.4-2.9 9-9.5ZM19 0c.7 3.3 1.2 3.8 4.5 4.5C20.2 5.2 19.7 5.7 19 9c-.7-3.3-1.2-3.8-4.5-4.5C17.8 3.8 18.3 3.3 19 0Z"/>
  </svg>
 </button>
{/if}
{#if assistant}
 <assistant.panel inputs={assistant.inputs} profile={assistant.profile} app={assistant.id} name={assistant.name} dark={suite.theme.dark} close={dismiss}/>
{:else if agentError}
 <div role="alert">{agentError}<button onclick={()=>agentError=''}>Close</button></div>
{/if}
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
 aside{position:fixed;z-index:84;left:50%;transform:translateX(-50%);bottom:calc(65px + env(safe-area-inset-bottom));max-width:95vw;width:max-content}
 button.kmRecovery{display:flex;gap:7px;align-items:center;justify-content:center;margin:0;min-height:44px;background:#252425;color:white;border:1px solid #ffffff55;border-radius:22px;box-shadow:0 3px 14px #0003;font:500 14px system-ui}
 button.kmRecovery svg{color:#ffce79}
 @media print{aside{display:none}}
 button.kmLaunch{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:85;
  display:grid;place-items:center;box-sizing:border-box;width:50px;height:50px;padding:0;margin:0;cursor:pointer;
  background:linear-gradient(145deg,#34373f,#101114 75%);color:white;border:1px solid #ffffff60;border-radius:50%;
  box-shadow:0 0 0 3px #ffffffcb,0 4px 15px #16181f40}
 button.kmLaunch:hover:enabled{background:#393d46;color:white}
 button.kmLaunch:focus-visible{outline:2px solid #626977;outline-offset:4px}
 @media(max-width:900px){button.kmLaunch{right:9px;bottom:calc(6px + env(safe-area-inset-bottom));width:44px;height:44px}}
 @media print{button.kmLaunch{display:none}}

 div{position:fixed;inset:45% auto auto 50%;transform:translateX(-50%);z-index:160;padding:12px 20px;background:#fafafa;color:#191b1e;border:1px solid #ddd;border-radius:14px;font:14px system-ui;box-shadow:0 16px 80px #0003}
 button{font:inherit;margin:5px;padding:8px 12px;cursor:pointer}
</style>
