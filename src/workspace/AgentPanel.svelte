<script lang="ts">
 import {onMount} from 'svelte'
 import {hosted} from './access'
 import type {AgentVocabulary,Inputs} from '../sdk/studio'
 import {command,promptBinding} from './agent'
 let {inputs,profile,app,name,close}:{inputs:Inputs;profile:AgentVocabulary;app:string;name:string;close:()=>void}=$props()
 let dialog:HTMLDialogElement,box:HTMLTextAreaElement
 let prompt=$state(''),notice=$state(''),busy=$state(false),source=$state('')
 let preview=$state.raw<ReturnType<typeof command>>()
 type Status={providers:string[];remaining:number;limit:number;signedIn:boolean}
 let status=$state.raw<Status>()
 const life=new AbortController()
 const field=promptBinding(()=>!life.signal.aborted)
 let job:AbortController|undefined
 async function refresh(){
  if(!hosted)return
  try{
   const r=await fetch('/api/agent',{cache:'no-store',mode:'same-origin',signal:life.signal})
   if(r.ok)status=await r.json()
  }catch{/* Local editing is independent of the network. */}
 }
 onMount(()=>{
  dialog.showModal()
  box.focus()
  void refresh()
  return ()=>{life.abort();job?.abort();dialog.close()}
 })
 function change(text:string){
  job?.abort();job=undefined;busy=false;preview=undefined;notice=''
  prompt=field.set(text)
 }
 function local(){
  preview=undefined;notice='';source='Local'
  try{preview=command(inputs,profile,prompt)}
  catch(e){notice=(e as Error).message}
 }
 async function remote(provider:string){
  change(prompt)
  const controller=job=new AbortController()
  busy=true
  try{
   const scope=inputs.propose({})
   const response=await fetch('/api/agent',{method:'POST',mode:'same-origin',cache:'no-store',
    headers:{'Content-Type':'application/json','X-KerfMesh':'1'},
    body:JSON.stringify({app,provider,prompt}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(22000)])})
   const result=await response.json()
   if(controller.signal.aborted)return
   if(!response.ok)throw Error(result.error||'Service unavailable. Use a local example.')
   inputs.preview(scope)
   source=provider
   preview=command(inputs,profile,result.command,provider)
  }catch(e){if(!controller.signal.aborted)notice=(e as Error).message}
  finally{if(job===controller){busy=false;job=undefined;void refresh()}}
 }
 function apply(){
  try{preview?.apply();close()}
  catch(e){preview=undefined;notice=(e as Error).message}
 }
</script>
<dialog bind:this={dialog} aria-labelledby="agent-name" oncancel={close}>
 <div class="heading"><strong id="agent-name">KerfMesh Assistant</strong><button class="close" aria-label="Close assistant" onclick={close}>×</button></div>
 <p class="app">{name}</p>
 <form onsubmit={e=>{e.preventDefault();if(!busy&&prompt.trim())local()}}>
  <label for="km-prompt">What would you like to change?</label>
  <textarea id="km-prompt" bind:this={box} rows="2" maxlength="200" value={prompt} placeholder={profile.examples[0]}
    oninput={e=>change(e.currentTarget.value)}
    onkeydown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}></textarea>
  {#if !preview}
   <div class="examples">{#each profile.examples as example}
    <button type="button" onclick={()=>{change(example);local()}}>{example}</button>
   {/each}</div>
   <div class="row">
    <small>Local commands · No daily limit</small>
    {#if busy}<button type="button" onclick={()=>change(prompt)}>Cancel request</button>
    {:else}<button class="primary" disabled={!prompt.trim()}>Preview</button>{/if}
   </div>
  {/if}
 </form>
 {#if busy}<p role="status">Interpreting command…</p>{/if}
 {#if notice}<p role="alert">{notice}</p>{/if}
 {#if preview}
  <h3>{source} · Review changes</h3>
  {#each preview.rows as row}
   <div class="line"><span>{row.field.path.at(-1)} · {row.field.label}</span><b>{row.from===row.to?row.to:row.from+' → '+row.to} {row.field.unit}</b></div>
  {/each}
  {#if preview.compare.length}
   <h3>Calculated results</h3>
   {#each preview.compare as [label,value]}<div class="line"><span>{label}</span><b>{value}</b></div>{/each}
  {/if}
  <div class="row"><button onclick={()=>{change(prompt);box.focus()}}>Edit command</button>
   {#if preview.rows.some(row=>row.from!==row.to)}
    <button class="primary" onclick={apply}>Apply changes</button>
   {:else}<b>Already set</b>{/if}
  </div>
  {#if preview.rows.some(row=>row.from!==row.to)}<small>Use Undo in {name} to reverse this edit.</small>{/if}
 {:else if status?.providers?.length}
  <section>
   <h3>Cloud interpretation</h3>
   <small>Only the command and app name go to the provider you choose. Leave out private information.</small>
   {#if status.signedIn}
    <p>{status.remaining} of {status.limit} requests left today · Shared capacity applies</p>
    {#each status.providers as provider}
     <button disabled={busy||!prompt.trim()||!status.remaining} onclick={()=>remote(provider)}>Ask {provider}</button>
    {/each}
   {:else}<p><a href="/account" target="_blank" rel="noopener">Sign in</a> to use cloud interpretation.</p>{/if}
  </section>
 {:else}
  <small>Commands run on this device. Cloud interpretation is unavailable.</small>
 {/if}
</dialog>
<style>
 dialog{box-sizing:border-box;position:fixed;margin:auto;padding:22px;width:min(480px,calc(100vw - 20px));max-height:90dvh;overflow:auto;color:#19191b;background:white;color-scheme:light;border:1px solid #ddd;border-radius:20px;box-shadow:0 18px 64px #0003;font:14px/1.4 system-ui,sans-serif}
 dialog::backdrop{background:#10121770}
 .heading,.row,.line{display:flex;gap:10px;justify-content:space-between;align-items:center}
 strong{font-size:21px;letter-spacing:-.8px}
 .app{margin:0 0 20px;color:#606366}
 textarea{box-sizing:border-box;border:1px solid #bbb;border-radius:11px;width:100%;font:16px/1.4 system-ui;color:#151617;background:#fafafa;padding:12px;margin:7px 0;resize:vertical}
 .examples{display:flex;flex-wrap:wrap;gap:6px}
 button{font:600 14px system-ui;cursor:pointer;color:inherit;background:white;border:1px solid #ddd;min-height:40px;border-radius:10px;padding:8px 12px}
 .examples button{font-size:13px;font-weight:500;min-height:35px;padding:7px 10px}
 button:hover{background:#efefef}
 .close{color:#171819;background:#f1f2f3;font-size:22px;border:none;line-height:1}
 .primary{background:#161719;color:white;border-color:#161719}
 .primary:hover{background:#353637}
 button:disabled{opacity:.5;cursor:default}
 .row{margin:17px 0 10px}
 small{color:#55585a;font:13px/1.45 system-ui;letter-spacing:normal}
 section{display:block}
 section button{display:inline-flex;margin-right:6px}
 section,.line{border-top:1px solid #e6e6e6;padding:8px 0}
 h3{font-size:15px;margin:12px 0 7px}
 .line b{text-align:right;font-weight:600}
 [role=alert]{color:#902417}
 a{color:inherit}
 :focus-visible{outline:2px solid #305aa0;outline-offset:2px}
 @media(max-width:410px){dialog{padding:15px}.row{flex-wrap:wrap}}
</style>
