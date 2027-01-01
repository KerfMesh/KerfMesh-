<script lang="ts">
 import {untrack,onDestroy} from 'svelte'
 import {requestSave,type Studio} from '../../sdk/studio'
 import {saveStudy,type StudyDoc} from '../../sdk/studies'
 import {spec} from './model'
 import {issue} from './revisions'
 import type {quote} from './quote'
 import RevisionList from './RevisionList.svelte'
 import {deviceJobs,localJob,newJob,persist,forget,link,exchange,push,pull,prepareOffline,type Job,type Row} from './duct-store'
 let {doc,local,studio,open}:{doc:StudyDoc;local:string;studio:Studio;open:boolean}=$props()
 let job=$state.raw<Job|undefined>(untrack(()=>local?localJob(local):undefined))
 let busy=$state(false),problem=$state(''),message=$state(''),conflict=$state(false)
 let account=$state(''),rows=$state.raw<Row[]>(),other=$state(''),ready=$state(false)
 let devices=$state.raw<ReturnType<typeof deviceJobs>>()
 let stale=$state(false)
 $effect(()=>{
  if(local&&navigator.serviceWorker)void navigator.serviceWorker.getRegistration('/duct-worker.js').then(reg=>{
   ready=!!reg?.active?.scriptURL.endsWith('/duct-worker.js')
  }).catch(()=>{})
 })
 const file=$derived(saveStudy(spec,doc))
 let timer:number
 function error(e:unknown){
  const reason=(e as Error).message
  if(reason.startsWith('Another tab'))stale=true
  if(reason==='Conflict'){
   conflict=true;problem='Newer cloud version. Your edits are still here. Open the cloud version separately or sync yours as a new job.'
  }else problem=e instanceof TypeError?'Connection unavailable. Retry online.':reason
 }
 async function run(action:()=>Promise<void>){
  if(busy)return
  busy=true;problem='';message=''
  try{await action()}catch(e){error(e)}finally{busy=false}
 }
 function schedule(){
  clearTimeout(timer)
  timer=window.setTimeout(()=>{if(job?.sync&&job.dirty&&!conflict&&!busy)void run(sync)},1400)
 }
 onDestroy(()=>clearTimeout(timer))
 function edit(text:string){
  if(!job||text===job.data.file||stale)return
  try{
   job=persist({...job,dirty:true,data:{...job.data,file:text}})
   message=''
   if(job.sync)schedule()
  }catch(e){error(e)}
 }
 $effect(()=>{
  const value=file
  untrack(()=>edit(value))
 })
 async function list(){
  const result=await exchange({action:'list'})
  account=result.owner
  return result.rows
 }
 function authorize(action:()=>Promise<void>){
  requestSave(studio,()=>void run(action))
 }
 async function browse(){
  rows=await list()
  devices=deviceJobs(account)
 }
 async function start(){
  await list()
  job=persist(newJob(account,{file,history:[]}))
 }
 function freeze(q:ReturnType<typeof quote>){
  const base=file,margin=Number(doc.values.marginPct)
  async function save(){
   if(!job)await start()
   if(base!==file||!job)throw Error('Draft changed. Review before issuing.')
   const history=issue(job.data.history,q,margin)
   job=persist({...job,dirty:true,data:{file,history}})
   message='Saved R'+history.length
   if(job.sync)schedule()
  }
  if(job)void run(save)
  else authorize(save)
 }
 async function sync(){
  if(!job||stale)return
  const base=job
  const result=await push(base)
  if(!job||job.local!==base.local)return
  job=persist({...job,version:result.version,dirty:base.stamp!==job.stamp})
  if(job.dirty)schedule()
  else message='Synced · version '+job.version
 }
 async function enable(){
  if(!job)await start()
  job=persist({...job!,sync:true,dirty:true})
  await sync()
 }
 async function offline(){
  if(!job)await start()
  await prepareOffline()
  ready=true;message='Offline ready. Bookmark the device link.'
 }
 async function copy(){
  if(!job)return
  const next=newJob(job.owner,{...job.data,file})
  job=persist({...next,sync:!stale})
  conflict=false;stale=false
  if(job.sync)await sync()
 }
 async function retrieve(key:string,owner:string){
  const cloud=await pull(owner,key)
  other=link(persist(cloud).local)
 }
 function reconnect(){
  if(job?.sync&&job.dirty&&!busy&&!conflict)void run(sync)
 }
 $effect(()=>{if(job?.sync&&job.dirty)untrack(schedule)})
 function clear(){
  if(!job||!confirm('Remove this device copy and local revision history? Unsynced changes will be lost.'))return
  try{
   forget(job);job=undefined;devices=undefined;message='Device copy removed.';conflict=false;problem='';ready=false
  }catch(e){error(e)}
 }
</script>
<svelte:window ononline={reconnect}/>
{#if job}
 <p role="status">{job.sync?(job.dirty?'Waiting to sync':'Synced · v'+job.version):'Device copy'} · {job.key.slice(0,8)} {busy?' · Working…':''}</p>
{/if}
{#if problem}<p role="alert">{problem}</p>{/if}
{#if open}
 <section aria-label="Quote revisions and sync">
  <RevisionList {doc} {studio} history={job?.data.history??[]} busy={busy||stale} {freeze}/>
  <hr/>
  <b>Offline &amp; sync</b>
  <p>Use a private phone. Device copies include costs and remain after sign-out. Bookmark the device link to reopen. Ordinary .kmduct files contain the design only.</p>
  {#if !job?.sync}<p>Enable sync to send this project, room, private rates and revisions to your account and keep edits synced.</p>{/if}
  <div>
   {#if !ready}<button disabled={busy} onclick={()=>job?run(offline):authorize(offline)}>Prepare offline</button>{/if}
   {#if stale}
    <button disabled={busy} onclick={()=>run(copy)}>Save as device copy</button>
   {:else if conflict&&job}
    <button disabled={busy} onclick={()=>run(()=>retrieve(job!.key,job!.owner))}>Load cloud copy</button>
    <button disabled={busy} onclick={()=>run(copy)}>Sync as new job</button>
   {:else if job?.sync}
    <button disabled={busy} onclick={()=>run(async()=>{
     if(job!.dirty)await sync()
     else{
      const remote=await pull(job!.owner,job!.key)
      if(remote.version!==job!.version)throw Error('Conflict')
      message='Up to date'
     }
    })}>Sync now</button>
    <button disabled={busy} onclick={()=>run(async()=>{job=persist({...job!,sync:false})})}>Pause sync</button>
   {:else}
    <button disabled={busy} onclick={()=>authorize(enable)}>Enable sync</button>
   {/if}
   <button disabled={busy} onclick={()=>authorize(browse)}>My jobs</button>
  </div>
  {#if message}<p role="status">{message}</p>{/if}
  {#if job}
   <a href={link(job.local)} target="_blank" rel="noopener">Open device copy ↗</a>
   <details><summary>Device storage</summary><button disabled={busy} onclick={clear}>Remove device copy</button></details>
  {/if}
  {#if other}<a href={other} target="_blank" rel="noopener">Open cloud copy in new tab ↗</a>{/if}
  {#if devices?.length}
   <b>On this device</b>
   {#each devices as item}
    <a href={link(item.local)} target="_blank" rel="noopener">{item.key.slice(0,8)} · {item.count} revisions {item.dirty?'· local changes':''} ↗</a>
   {/each}
  {/if}
  {#if rows}
   <b>In your account</b>
   {#each rows as row}
    <button disabled={busy} onclick={()=>run(()=>retrieve(row.key,account))}>Load {row.key.slice(0,8)} · v{row.version} · {new Date(row.modified).toLocaleString()}</button>
   {:else}<p>No synced jobs yet.</p>{/each}
  {/if}
 </section>
{/if}
<style>
 section{display:grid;grid-template-columns:minmax(0,1fr);padding:12px;border-radius:12px;background:white;gap:9px;min-width:0;font:14px/1.45 system-ui;color:#152224;overflow-wrap:anywhere}
 div{display:flex;flex-wrap:wrap;gap:6px}
 button,summary,a{box-sizing:border-box;display:block;min-height:44px;padding:10px;background:white;border:1px solid #b8c9c7;border-radius:8px;color:#184c47;font:600 14px system-ui;cursor:pointer}
 div button{flex:auto}a{background:#e9f5f3}hr{width:100%;border:0;border-top:1px solid #d7e0df}
 p{font:14px/1.4 system-ui;color:#47575a;margin:3px 0}p[role=alert]{color:#983d19}p[role=status]{color:#125f54}
</style>
