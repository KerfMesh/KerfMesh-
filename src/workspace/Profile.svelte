<script lang="ts">
 import {hosted,session,refreshSession} from './access'

 let {ask}:{ask?:()=>void}=$props()
 let trigger=$state<HTMLButtonElement>()!,root:HTMLDivElement
 let open=$state(false),checking=$state(false),failed=$state(false)
 let top=$state(0)
 function close(){open=false}
 function outside(event:Event){
  if(open&&!event.composedPath().includes(root))close()
 }
 function escape(event:KeyboardEvent){
  if(open&&event.key==='Escape'){
   event.preventDefault()
   event.stopImmediatePropagation()
   close()
   trigger.focus()
  }
 }
 async function toggle(){
  if(open){close();return}
  top=Math.min(trigger.getBoundingClientRect().bottom+9,window.innerHeight-100)
  open=true
  failed=false
  checking=true
  await refreshSession()
  checking=false
 }
 async function logout(){
  checking=true
  try{
   const response=await fetch('/api/google/logout',{method:'POST',mode:'same-origin',cache:'no-store'})
   if(!response.ok)throw Error()
   const state=await refreshSession()
   if(!state||state.provider==='Google')throw Error()
   close()
   trigger.focus()
  }catch{failed=true}
  finally{checking=false}
 }
</script>
<svelte:window onpointerdowncapture={outside} onfocusincapture={outside} onkeydowncapture={escape} onresize={close}/>
<div class="kmProfile" bind:this={root}>
 {#if ask}<button class="agent-button" aria-label="KerfMesh Assistant" title="KerfMesh Assistant" onclick={()=>{close();ask?.()}}>AI</button>{/if}
 {#if hosted}
 <button class="avatar" aria-label="Profile" title="Profile" bind:this={trigger}
  aria-expanded={open} aria-controls={open?'km-profile-panel':undefined} onclick={toggle}>
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
   <circle cx="12" cy="8" r="3.75"/><path d="M4.5 20c.4-4 3-6 7.5-6s7.1 2 7.5 6"/>
  </svg>
  {#if $session?.provider}<i aria-hidden="true"></i>{/if}
 </button>
 {#if open}
  <div class="card" id="km-profile-panel" role="group" aria-label="Profile options" style:top={top+'px'} style:max-height={'calc(100dvh - '+(top+8)+'px)'}>
   <div class="status" role="status">
    {#if checking}Checking account…
    {:else if !$session}Account unavailable
    {:else if $session.blocked}
     <b>Account blocked</b><div>Saving is disabled for this account</div>
    {:else if $session.provider}
     <b>{$session.owner?'Site owner':$session.member?'KerfMesh member':'Signed in'}</b>
     <div>Connected with {$session.provider}</div>
    {:else}
     <b>Guest</b><div>Sign in to save your work</div>
    {/if}
   </div>
   {#if !checking}
    {#if $session?.provider===null}
     <a class="login" href="/account" target="_blank" rel="noopener" onclick={close}>Sign in or sign up <span aria-hidden="true">↗</span></a>
    {:else}
     <a href="/account" target="_blank" rel="noopener" onclick={close}>My account <span aria-hidden="true">↗</span></a>
    {/if}
    {#if $session?.owner}
     <a href="/analytics/users" target="_blank" rel="noopener" onclick={close}>Users &amp; activity <span aria-hidden="true">↗</span></a>
     <a href="/analytics" target="_blank" rel="noopener" onclick={close}>Owner analytics <span aria-hidden="true">↗</span></a>
    {/if}
   {/if}
   <a href="/duct-planner/" target="_blank" rel="noopener" onclick={close}>Duct planning guide <span aria-hidden="true">↗</span></a>
   <a href="/interior-designer/" target="_blank" rel="noopener" onclick={close}>3D room planning guide <span aria-hidden="true">↗</span></a>
   <a href="/privacy" target="_blank" rel="noopener" onclick={close}>Privacy <span aria-hidden="true">↗</span></a>
   {#if !checking&&$session?.provider}
    <div class="exit">
     {#if $session.provider==='Google'}
      <button onclick={logout}>Sign out</button>
     {:else}
      <a href="/signout-with-chatgpt?return_to=%2Faccount" target="_blank" rel="noopener" onclick={close}>Sign out <span aria-hidden="true">↗</span></a>
     {/if}
    </div>
   {/if}
   {#if failed}<div role="alert">Sign-out could not be confirmed. Check My account.</div>{/if}
  </div>
 {/if}
 {/if}
</div>
<style>
 .kmProfile .agent-button{display:grid;place-items:center;min-width:34px;width:34px;min-height:34px;height:34px;border:1px solid #ffffff2b;background:#ffffff12;color:white;border-radius:9px;font:650 13px system-ui;padding:0;cursor:pointer;margin-right:5px}
 .kmProfile .agent-button:enabled:hover{background:#ddd;color:#111}
 @media(max-width:440px){.kmProfile .agent-button{min-width:30px;width:30px;margin-right:2px}.kmProfile{padding-left:0}}

 .kmProfile{flex:none;margin-left:auto;padding-left:4px;display:flex;align-items:center}
 .kmProfile button.avatar{position:relative;display:grid;place-items:center;width:36px;height:36px;padding:0;min-width:0;border-radius:50%;background:#ffffff10;color:#fff;border:1px solid #ffffff42;cursor:pointer}
 .kmProfile button.avatar:is(:hover,[aria-expanded=true]){background:#ffffff26;color:white;border-color:#ffffffaa}
 i{position:absolute;bottom:-1px;right:-1px;width:11px;height:11px;background:#73e1ae;border:2px solid #17181a;border-radius:50%}
 .card{position:fixed;right:clamp(8px,1.4vw,22px);z-index:150;width:min(250px,calc(100vw - 16px));overflow:auto;box-sizing:border-box;background:white;color:#17181a;color-scheme:light;box-shadow:0 16px 44px #1113,0 3px 6px #1111;border:1px solid #dddfe2;border-radius:16px;padding:7px;font:14px/1.45 system-ui;text-align:left;letter-spacing:normal}
 .status,.exit{padding:9px 12px 13px;border-bottom:1px solid #e8e9eb;margin-bottom:6px}
 .status b{font-size:16px;letter-spacing:-.4px}
 .status div{font-size:13px;color:#62656b;margin-top:2px}
 .exit{padding:5px 0 0;border:0;border-top:1px solid #e8e9eb;margin:5px 0 0}
 .kmProfile .card a,.kmProfile .card .exit button{box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;width:100%;min-height:42px;font:550 14px system-ui;letter-spacing:normal;text-decoration:none;border-radius:9px;color:inherit;background:none;padding:10px 12px;border:0;cursor:pointer}
 .kmProfile .card a:hover,.kmProfile .card .exit button:enabled:hover{background:#eff0f1}
 .kmProfile .card a.login{background:#191b1e;color:white;margin:8px 0 4px}
 .kmProfile .card a.login:hover{background:#36383d}
 .card span{opacity:.65}
 .kmProfile :is(a,button):focus-visible{outline:2px solid #6195d9;outline-offset:-2px}
 @media(max-width:450px){.kmProfile{padding:0}.kmProfile button.avatar{width:32px;min-height:32px;height:32px}}
 @media print{.kmProfile{display:none}}
</style>
