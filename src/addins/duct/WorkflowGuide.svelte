<script lang="ts">
 import {onMount,tick} from 'svelte'
 import {steps,destination,visit,type Target} from './workflow'
 import type {V} from './model'
 import Diagram from './WorkflowDiagram.svelte'

 let {v,shown,offerGuide,jump}:{v:V;shown:boolean;offerGuide:boolean;jump:(target:Target,exports:boolean)=>boolean}=$props()
 let modal:HTMLDialogElement,body:HTMLDivElement,launcher:HTMLButtonElement
 let index=$state(0),topics=$state(false),paused=$state(false)
 const current=$derived(steps[index])
 const last=$derived(index===steps.length-1)
 const id=$props.id()
 function go(i:number){
  index=i;topics=false
  void tick().then(()=>{body.scrollTop=0;body.focus({preventScroll:true})})
 }
 function open(){
  if(modal.open||!shown)return
  modal.showModal()
  go(index)
 }
 function leave(resume=false){
  visit.dismiss()
  modal.close()
  paused=resume
  if(!resume)index=0
  launcher.focus({preventScroll:true})
 }
 function show(){
  if(jump(destination(index,v),last))leave(true)
  else leave(false) // The existing study alert explains a rejected mode change.
 }
 onMount(()=>{
  if(!offerGuide||!visit.offer(location.search))return
  // The host finishes activating and unhiding the add-in after mount.
  const frame=requestAnimationFrame(()=>{
   if(launcher.getClientRects().length&&!document.querySelector('dialog[open]'))open()
  })
  return ()=>cancelAnimationFrame(frame)
 })
 $effect(()=>{if(!shown&&modal?.open)modal.close()})
</script>

<button class="launch" data-guide-paused={paused||undefined} bind:this={launcher} onclick={open} aria-haspopup="dialog"
 title={paused?'Resume workflow guide':'Duct Planner workflow guide'} aria-label={paused?'Resume workflow guide':'Workflow guide'}>
 <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 6C9 4 5 3 2 4v15c3-1 7 0 10 2 3-2 7-3 10-2V4c-3-1-7 0-10 2v15"/>
 </svg>
 {paused?'Resume':'Guide'}
</button>
<dialog bind:this={modal} aria-label="Duct Planner workflow guide" oncancel={e=>{e.preventDefault();leave()}}>
  <div class="top">
   <b>Duct Planner guide</b>
   <button class="skip" onclick={()=>leave()}>{last&&!topics?'Close':'Skip guide'}</button>
  </div>
  <div class="progress" role="progressbar" aria-label="Guide progress" aria-valuenow={index+1} aria-valuemin="1" aria-valuemax={steps.length}>
   {#each steps as step,i}<span class={{filled:i<=index}}></span>{/each}
  </div>
  <div class="meta">
   <span>Step {index+1} of {steps.length}</span>
   <button aria-expanded={topics} aria-controls={id} onclick={()=>{topics=!topics;body.scrollTop=0}}>
    <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1 3H3M5 3H15M1 8H3M5 8H15M1 13H3M5 13H15"/></svg>
    {topics?'Return to step':'All steps'}
   </button>
  </div>
  <div class="body" {id} bind:this={body} tabindex="-1" role="group" aria-label={topics?'All steps':current.title}>
  {#if topics}
   <div class="topics">
    {#each steps as step,i}
     <button aria-current={i===index?'step':undefined} onclick={()=>go(i)}><span>{i+1}</span>{step.topic}</button>
    {/each}
   </div>
  {:else}
   <Diagram {index}/>
   <div aria-live="polite" aria-atomic="true">
    <h2>{current.title}</h2>
    <div class="path">{current.path}</div>
    {#each current.tips as tip}<p>{tip}</p>{/each}
   </div>
  {/if}
  </div>
  {#if !topics}
   <div class="dock">
    <button class="show" onclick={show}>{current.action}</button>
    <small>Tap Resume in the top bar to return.</small>
   </div>
   <div class="nav">
    {#if index>0}<button onclick={()=>go(index-1)}>Back</button>{/if}
    <button class="primary" onclick={()=>last?leave():go(index+1)}>{last?'Finish':'Next'}</button>
   </div>
  {/if}
</dialog>

<style>
 button{cursor:pointer;display:inline-flex;justify-content:center;align-items:center;gap:6px;min-height:44px;
  background:transparent;color:inherit;border:0;border-radius:9px;padding:0 12px;font:600 .9rem/1.25 system-ui}
 .launch{color:white;background:#ffffff16;border:1px solid #ffffff40;min-height:36px;font-size:.875rem;padding:0 9px}
 .launch:hover{background:#ffffff2e}
 dialog{--pad:clamp(16px,4vw,26px);position:fixed;inset:0;margin:auto;padding:0;border:0;border-radius:20px;
  width:min(500px,calc(100vw - 22px));max-width:none;max-height:calc(100dvh - 28px);box-sizing:border-box;overflow:hidden;
  font:400 1rem/1.45 system-ui;color-scheme:light;text-align:left;letter-spacing:normal;white-space:normal;
  color:#191e22;background:white;box-shadow:0 24px 76px #080e1754}
 dialog[open]{display:flex;flex-direction:column}
 dialog::backdrop{background:#10182399}
 .top,.meta,.nav,.progress{display:flex;align-items:center;justify-content:space-between;padding:0 var(--pad);flex:none}
 .top{padding-top:9px;padding-bottom:5px}
 .top b{font-weight:650;letter-spacing:-.3px}
 .meta,.skip{font-size:.875rem;color:#425059}
 .meta button,.skip{margin-right:-8px;padding:0 8px}
 .progress{gap:4px}
 .progress span{flex:1;height:4px;background:#e3e8e9;border-radius:4px}
 .progress .filled{background:#12675d}
 .body{overflow:auto;overscroll-behavior:contain;padding:0 var(--pad) 4px;outline:none}
 h2{font:650 clamp(1.25rem,5vw,1.5rem)/1.18 system-ui;letter-spacing:-.6px;margin:18px 0 6px;color:#13181d}
 .path{color:#126259;font-size:.875rem;font-weight:650}
 p{margin:11px 0;color:#323e45;font:400 1rem/1.45 system-ui}
 .show,.topics button,.nav button{border:1px solid #c6cfd1}
 .dock{flex:none;padding:6px var(--pad) 10px}
 .show{width:100%;background:#f7f9f9}
 small{display:block;text-align:center;color:#546067;font:400 .8125rem/1.35 system-ui;letter-spacing:normal;margin-top:6px}
 .topics{display:grid;gap:6px}
 .topics button{justify-content:start;text-align:left}
 .topics span{color:#53636a;width:24px;font-variant-numeric:tabular-nums}
 .topics [aria-current]{background:#e5f3ee;color:#10544a;border-color:#45887b}
 .nav{border-top:1px solid #ddd;padding-block:12px;gap:10px}
 .nav button{flex:1;font-size:1rem}
 .nav .primary{flex:1.5;background:#182322;color:white;border-color:#182322}
 dialog button:hover{background:#edf2f2}
 dialog button.primary:hover{background:#294942}
 button:focus-visible{outline:3px solid #279b90;outline-offset:-3px}
 @media(max-width:800px){.launch{min-height:44px;padding:0 7px;font-size:.8125rem}}
 @media(max-width:540px){.launch svg{display:none}.launch{padding:0 5px;border:none}}
 @media(max-width:359px){.launch{font-size:.75rem}.top b{font-size:.9rem}}
 @media(max-height:700px){
  .body{padding-bottom:0}.top{padding-block:1px}.dock,.nav{padding-block:6px}
  h2{margin-top:10px}p{margin:8px 0;line-height:1.36}
 }
 @media(max-height:480px){small{display:none}.meta button,.skip{min-height:36px}}
 @media(max-height:600px){.top{padding-block:0}.nav{padding-block:6px}h2{margin-top:6px}}
</style>
