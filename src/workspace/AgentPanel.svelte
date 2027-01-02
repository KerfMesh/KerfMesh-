<script lang="ts">
 import Dictate from './Dictate.svelte'
 import {onMount,untrack,tick} from 'svelte'
 import {hosted} from './access'
 import type {AgentVocabulary,Inputs} from '../sdk/studio'
 import Icon from '../sdk/ui/Glyph.svelte'
 import {command,promptBinding} from './agent'
 import {advise,appliedPlan,journal,clearJournal,record,type Answer,type Plan} from './agent-insights'
 import {deviceReady,translateOnDevice} from './device-agent'
 import type {Phone} from './phone-agent'
 import './assistant.css'

 let {inputs,profile,app,name,dark,close}:{
  inputs:Inputs;profile:AgentVocabulary;app:string;name:string;dark:boolean;close:()=>void
 }=$props()
 let dialog:HTMLDialogElement,box=$state<HTMLTextAreaElement>(),feed:HTMLDivElement
 let mode=$state<'Agent'|'Command'>('Agent'),history=$state(false),device=$state(false)
 let prompt=$state(''),notice=$state(''),busy=$state(false),source=$state('')
 let preview=$state.raw<Plan>(),answer=$state.raw<Answer>()
 let entries=$state.raw(untrack(()=>journal(inputs)))
 let focus=$state(untrack(()=>entries[0]?.focus))
 const ideas=$derived(mode==='Agent'?profile.ideas??profile.examples:profile.examples)
 type Status={phone?:Phone;providers:string[];remaining:number;limit:number;signedIn:boolean}
 let status=$state.raw<Status>()
 const life=new AbortController()
 const field=promptBinding(()=>!life.signal.aborted)
 let job:AbortController|undefined
 async function refresh(){
  if(!hosted)return
  try{
   const r=await fetch('/api/agent',{cache:'no-store',mode:'same-origin',signal:life.signal})
   if(!r.ok)return
   const info=await r.json()
   if(Array.isArray(info?.providers))status=info
  }catch{/* Commands remain local when the connection is unavailable. */}
 }
 onMount(()=>{
  dialog.showModal()
  if(matchMedia('(pointer:fine)').matches)box?.focus()
  else dialog.focus()
  void refresh()
  void deviceReady().then(ready=>{if(!life.signal.aborted)device=ready})
  return ()=>{life.abort();job?.abort();dialog.close()}
 })
 function change(text:string){
  job?.abort();job=undefined;busy=false;preview=undefined;answer=undefined;notice=''
  prompt=field.set(text)
 }
 function reset(){
  change('')
  feed.scrollTop=0
  box?.focus()
 }
 function local(){
  change(prompt)
  source='Local'
  try{
   const result=mode==='Agent'?advise(inputs,profile,prompt,focus):command(inputs,profile,prompt)
   if('rows' in result)preview=result
   else{
    answer=result;focus=result.focus;prompt=field.set('')
    entries=record(inputs,result,source)
   }
   box?.blur()
  }catch(e){notice=(e as Error).message}
  feed.scrollTop=0
 }
 async function cloud(provider:string,signal:AbortSignal){
  const response=await fetch('/api/agent',{method:'POST',mode:'same-origin',cache:'no-store',
   headers:{'Content-Type':'application/json','X-KerfMesh':'1'},
   body:JSON.stringify({app,provider,prompt}),signal})
  const result=await response.json()
  if(!response.ok)throw Error(result.error||'Service unavailable. Use a local example.')
  return result.command
 }
 async function translate(provider:string,signal:AbortSignal){
  if(provider==='Ollama'){
   const {askPhone}=await import('./phone-agent')
   signal.throwIfAborted()
   return askPhone(status?.phone?.publicKey,app,prompt,signal)
  }
  return provider==='Device'?translateOnDevice(profile,prompt,signal):cloud(provider,signal)
 }
 async function remote(provider:string){
  change(prompt)
  const controller=job=new AbortController()
  busy=true
  try{
   const scope=inputs.propose({})
   const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(provider==='Ollama'?120000:22000)])
   const text=await translate(provider,signal)
   signal.throwIfAborted()
   inputs.preview(scope)
   source=provider
   preview=command(inputs,profile,text,provider)
   feed.scrollTop=0
  }catch(e){if(!controller.signal.aborted)notice=(e as Error).name==='TimeoutError'?'Request timed out. Try a local command.':(e as Error).message}
  finally{if(job===controller){busy=false;job=undefined;void refresh()}}
 }
 function apply(){
  if(!preview)return
  try{
   preview.apply()
   entries=record(inputs,appliedPlan(preview),source,true)
   close()
  }catch(e){preview=undefined;notice=(e as Error).message}
 }
 async function toggleHistory(){
  history=!history
  await tick()
  feed.scrollTop=0
 }
</script>
<dialog class={['kmAgent',{dark}]} bind:this={dialog} aria-labelledby="agent-name" oncancel={close}>
 <div class="agentTop">
  <span class="mark"><Icon name="spark" size={22}/></span>
  <div><h2 id="agent-name">KerfMesh Assistant</h2><small>{name}</small></div>
  <button class="square push" aria-label={history?'Back to assistant':'History'} title={history?'Back':'History'} disabled={busy} onclick={toggleHistory}>
   <Icon name={history?'back':'history'} size={20}/>
  </button>
  <button class="square" aria-label="Close assistant" title="Close" onclick={close}><Icon name="close" size={20}/></button>
 </div>
 {#if !history}
  <div class="modes" role="group" aria-label="Assistant mode">
   {#each ['Command','Agent'] as tab}
    <button aria-pressed={mode===tab} onclick={()=>{if(mode!==tab){change(prompt);mode=tab==='Agent'?'Agent':'Command';feed.scrollTop=0}}}>
     <Icon name={tab==='Agent'?'spark':'command'} size={17}/>{tab}
    </button>
   {/each}
  </div>
 {/if}
 <div class="agentFeed" bind:this={feed}>
  {#if history}
   <div class="pair"><h3>History</h3>
    {#if entries.length}<button onclick={()=>{clearJournal(inputs);entries=[];focus=undefined}}><Icon name="clear" size={15}/>Clear history</button>{/if}
   </div>
   <p>{inputs.track?'Last 20 answers and applied edits for this open design. Cleared on reload.':'History is off in Inputs.'}</p>
   {#each entries as entry}
    <details>
     <summary><Icon name={entry.applied?'check':'edit'}/><span>{entry.title}
      <small>{entry.applied?'Applied':'Answer'} · {entry.source} · {new Date(entry.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small></span>
      <Icon name="down" size={16}/></summary>
     {@render report(entry.lines)}
    </details>
   {:else}<div class="blank"><Icon name="history" size={28}/><h4>No activity yet</h4></div>{/each}
  {:else if preview}
   <small>{source} · {name}</small>
   <h3>Review changes</h3>
   {#each preview.rows as row}
    <div class="metric"><span>{row.field.path.at(-1)} · {row.field.label}</span>
     <b>{row.from===row.to?row.to:row.from+' → '+row.to} {row.field.unit}</b></div>
   {/each}
   {#if preview.compare.length}
    <h4>Calculated results</h4>
    {@render report(preview.compare)}
   {/if}
   <p>Check dimensions and assumptions before applying. {profile.reviewNote??'Use Undo in '+name+' to reverse the edit.'}</p>
  {:else if answer}
   <small>From this design</small><h3>{answer.title}</h3>
   {@render report(answer.lines)}
   {#if answer.focus}<p>Ask another question or refer to this input as “it”.</p>{/if}
   <button onclick={reset}><Icon name="plus"/>New request</button>
  {:else}
   <h3>{mode==='Agent'?'What would you like to do?':'Enter a design command'}</h3>
   <p>{mode==='Agent'?'Ask about this design or plan a change. You review every edit.':'Use a name, value and unit. Join edits with “and” to preview them together.'}</p>
   <div class="ideas">
    {#each ideas as idea,index}
     <button disabled={busy} onclick={()=>{change(idea);local()}}>
      <Icon name={mode==='Command'?'command':['edit','search','ruler','Inputs'][index]??'spark'}/>
      <span>{idea}</span><Icon name="arrow" size={16}/>
     </button>
    {/each}
   </div>
  {/if}
 </div>
 {#snippet report(lines:[string,string][])}
  {#each lines as [label,value]}<div class="metric"><span>{label}</span><b>{value}</b></div>{/each}
 {/snippet}
 {#if !history}
  <div class="agentFoot">
   {#if preview}
    <div class="pair">
     <button onclick={async()=>{change(prompt);await tick();box?.focus()}}><Icon name="Design" size={16}/>Edit command</button>
     {#if preview.rows.some(r=>r.from!==r.to)}
      <button class="go" onclick={apply}><Icon name="check"/>Apply changes</button>
     {:else}<b>Already set</b>{/if}
    </div>
   {:else}
    {#if notice}<p role="alert">{notice}</p>{/if}
    {#if mode==='Agent'&&(device||status?.providers.length)}
     <div class="providers">
      {#if device}<button disabled={busy||!prompt.trim()} onclick={()=>remote('Device')}><Icon name="device"/>On-device AI</button>{/if}
      {#if status?.providers.length}
       {#if status.signedIn}
        {#if status.providers.includes('Ollama')}<small>Ask Ollama sends this request and app name to the owner’s phone. Leave out confidential details. Allow up to two minutes.</small>{/if}
        {#each status.providers as provider}
         <button disabled={busy||!prompt.trim()||!status.remaining} onclick={()=>remote(provider)}><Icon name="cloud"/>Ask {provider}</button>
        {/each}
        <small>{status.remaining} of {status.limit} left today. Only your request and app type go to the selected provider.</small>
       {:else}<a href="/account" target="_blank" rel="noopener">Continue with Google for AI</a>{/if}
      {/if}
     </div>
    {/if}
    {#if mode==='Agent'&&status?.phone&&['Busy','Offline'].includes(status.phone.state)}
     <div class="pair"><small>Ollama · {status.phone.state}</small><button disabled={busy} onclick={refresh}>Refresh</button></div>
    {/if}
    {#if profile.dictation&&!busy}<Dictate text={prompt} {change}/>{/if}
    <form onsubmit={e=>{e.preventDefault();if(!busy&&prompt.trim())local()}}>
     <textarea id="km-prompt" aria-label="Design request" bind:this={box} rows="2" maxlength="200" value={prompt}
      placeholder={mode==='Command'?profile.examples[0]:answer?'Ask a follow-up…':'Ask about your design…'}
      oninput={e=>change(e.currentTarget.value)}
      onkeydown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}></textarea>
     <div class="pair">
      <small><Icon name="device" size={15}/>Local · Unlimited</small>
      {#if busy}<button type="button" onclick={()=>change(prompt)}>Cancel request</button>
      {:else}<button class="go" disabled={!prompt.trim()}>{mode==='Command'?'Preview':'Ask'}<Icon name="send" size={16}/></button>{/if}
     </div>
    </form>
    {#if busy}<small role="status">Interpreting your request…</small>
    {:else if mode==='Agent'&&!status?.providers.length}<small>Local tools active · Cloud AI unavailable</small>{/if}
   {/if}
  </div>
 {/if}
</dialog>
