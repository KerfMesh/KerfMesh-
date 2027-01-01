<script lang="ts">
 import Icon from '../sdk/ui/Glyph.svelte'
 import {storageRoom} from '../sdk/storage-room'
 import type {Suite} from './suite.svelte'
 import {Inputs} from '../sdk/studio'
 import type {Snapshot} from '../sdk/recovery'
 let {suite}:{suite:Suite}=$props()
 let entries=$state.raw<Snapshot[]>([]),error=$state(''),opened=$state(false)
 const current=$derived.by(()=>{void suite.version;return suite.sessions.get(suite.active)?.studio.recovery})
 const paused=$derived.by(()=>{void suite.version;return current?.paused})
 const enabled=$derived.by(()=>{void suite.version;return current?.active})
 const updated=$derived.by(()=>{void suite.version;return current?.lastUpdate})
 const warning=$derived.by(()=>{void suite.version;return current?.error})
 $effect(()=>{if(paused)opened=true})
 $effect(()=>{
  if(!opened)return
  reload()
  function refresh(event:StorageEvent){
   if(event.storageArea===suite.storage&&(event.key===null||event.key.startsWith('km.recovery.v1.')))reload()
  }
  window.addEventListener('storage',refresh)
  window.addEventListener('pageshow',reload)
  return ()=>{window.removeEventListener('storage',refresh);window.removeEventListener('pageshow',reload)}
 })
 function reload(){
  try{entries=suite.disk?.list()??[]}catch{entries=[];error='Cannot read device storage.'}
 }
 function run(action:()=>void){
  try{error='';action();suite.version++}catch(e){error=e instanceof DOMException?'Storage unavailable or full. Save a project file.':(e as Error).message}
  reload()
 }
 function protectedSave(action:()=>void){
  const studio=suite.sessions.get(suite.active)?.studio
  const inputs=studio?.inputs
  if(studio?.requestSave)studio.requestSave(()=>{if(suite.page==='Apps'&&studio.inputs===inputs&&suite.sessions.get(suite.active)?.studio===studio)run(action)})
  else if(studio)run(action)
 }
 function toggle(enable:boolean){
  const checkpoint=current
  if(!checkpoint||checkpoint.active===enable)return
  const active=suite.active
  const settings=new Inputs('workspace.recovery',{document:active,revision:()=>suite.version,
   fields:()=>[{id:'enabled',label:'Keep a recovery copy',path:['Workspace','Recovery'],type:'boolean',unit:'',scope:'preference',target:active,trackable:false}],
   read:()=>checkpoint.active,commit:v=>v.enabled?checkpoint.start():checkpoint.stop(),undo(){},redo(){},locate(){}},
   ()=>suite.active===active&&current===checkpoint&&suite.page==='Apps')
  settings.apply(settings.propose({enabled:enable}))
 }
 function remove(row:Snapshot){
  if(!confirm('Delete this local recovery copy? Saved files are unchanged.'))return
  suite.disk!.remove(row)
  for(const session of suite.sessions.values())if(session.studio.recovery?.owns(row.key))session.studio.recovery.stop()
 }
 function download(file:File){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file)
  a.download=file.name
  try{a.click()}finally{setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
 }
 function stored(row:Snapshot){
  const meta=suite.packages.find(p=>p.meta.id===row.app)?.meta
  if(!meta)throw Error('The add-in for this copy is unavailable.')
  if(suite.status(meta)==='Disabled')throw Error('Enable this add-in first.')
  return suite.disk!.file(row,meta)
 }
</script>
<section>
 <button class="summary" aria-expanded={opened} onclick={()=>opened=!opened}>
  <Icon name="history" size={17}/> Device recovery
  <span>{paused?'Paused':enabled?'On':''}</span><Icon name={opened?'up':'down'} size={14}/>
 </button>
 {#if opened}
  {#if warning||error}<p role="alert">{error||warning}</p>{/if}
  {#if updated}<p>Last confirmed on this device · {new Date(updated).toLocaleString()}</p>{/if}
  {#if current?.ready}
   <div class="actions">
    <button class={{go:!enabled&&!paused}} aria-pressed={enabled} onclick={()=>enabled?run(()=>toggle(false)):protectedSave(()=>toggle(true))}>{enabled?'Stop automatic updates':paused?'Retry last copy':'Enable for this workspace'}</button>
    {#if paused}
     <button class="go" onclick={()=>protectedSave(()=>current!.saveSeparate())}><Icon name="duplicate" size={15}/>Save separate copy</button>
    {/if}
    <button onclick={()=>protectedSave(()=>download(current!.exportCurrent()))}><Icon name="download" size={15}/>Download current project</button>
    {#if paused}<button onclick={()=>run(()=>current?.stop())}>Stop recovery</button>{/if}
   </div>
   {#if enabled}<p role="status">Recovery is on for this workspace. Each committed edit is checked against the local copy.</p>{/if}
   <p>{paused?'A separate copy resumes updates here without replacing any stored copy. Download the current project if storage is full.':'Updates include committed edits, measurements and prices. Copies stay on this browser until deleted or cleared.'}</p>
  {/if}
  {#if !suite.disk}<p>Device storage unavailable.</p>{/if}
  <p>{entries.length} of 8 copies · {Math.ceil(entries.reduce((n,r)=>n+r.bytes,0)/1000)} kB of project data</p>
  {#await storageRoom(navigator.storage)}
   <p>Checking available space…</p>
  {:then description}<p role="status">{description}</p>
  {:catch}<p>Site quota unavailable. Keep a separate download.</p>{/await}
  {#each entries as row}
   <div class="entry" role="group" aria-label={row.app+' recovery from '+new Date(row.at).toLocaleString()}>
    <b>{suite.packages.find(p=>p.meta.id===row.app)?.meta.name??row.app} · {row.document.slice(0,8)}</b>
    {#if current?.owns(row.key)}<span class="marker">{paused?'Previous copy':'This workspace'}</span>{/if}
    <p>{new Date(row.at).toLocaleString()} · {Math.ceil(row.bytes/1000)} kB</p>
    <div class="actions">
     <button disabled={suite.busy} onclick={()=>run(()=>void suite.openProject(stored(row)))}>Open a copy</button>
     <button disabled={suite.busy} onclick={()=>protectedSave(()=>download(stored(row)))}>Download stored copy</button>
     <button disabled={suite.busy} onclick={()=>run(()=>remove(row))}>Delete copy</button>
    </div>
   </div>
  {:else}<p>No recovery copies yet.</p>{/each}
 {/if}
</section>
<style>
 section{margin:10px 0;color:var(--ink);font:13px/1.45 system-ui}
 section button.summary{width:100%;justify-content:flex-start}
 span{margin-left:auto;color:var(--secondary)}
 .marker{display:inline-block;margin:3px 0 0 6px;border:1px solid var(--rule);padding:2px 7px;border-radius:10px;font-size:12px}
 .entry{border-top:1px solid var(--rule);margin-top:10px;padding:10px 0}
 .actions{display:flex;flex-wrap:wrap;gap:6px;margin:9px 0}
 section button{min-height:44px}
 p{margin:6px 0;color:var(--secondary)}
 p[role=alert]{color:var(--ink);border-inline-start:3px solid #c88731;padding:5px 9px}
</style>
