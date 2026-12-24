<script lang="ts">
 import {storageRoom} from '../sdk/storage-room'
 import type {Suite} from './suite.svelte'
 import {Inputs} from '../sdk/studio'
 import type {Snapshot} from '../sdk/recovery'
 let {suite}:{suite:Suite}=$props()
 let entries=$state.raw<Snapshot[]>([]),error=$state(''),opened=$state(false)
 const current=$derived.by(()=>{void suite.version;return suite.sessions.get(suite.active)?.studio.recovery})
 const paused=$derived.by(()=>{void suite.version;return current?.paused})
 const enabled=$derived.by(()=>{void suite.version;return current?.active})
 function reload(){
  try{entries=suite.disk?.list()??[]}catch{error='Cannot read device storage.'}
 }
 function run(action:()=>void){
  try{error='';action();suite.version++}catch(e){error=e instanceof DOMException?'Storage unavailable or full. Save a project file.':(e as Error).message}
  reload()
 }
 function protectedSave(action:()=>void){
  const studio=suite.sessions.get(suite.active)?.studio
  if(studio?.requestSave)studio.requestSave(()=>{if(suite.page==='Apps')run(action)})
  else if(studio)run(action)
 }
 function toggle(){
  const checkpoint=current
  if(!checkpoint)return
  const active=suite.active
  const settings=new Inputs('workspace.recovery',{document:active,revision:()=>suite.version,
   fields:()=>[{id:'enabled',label:'Keep a recovery copy',path:['Workspace','Recovery'],type:'boolean',unit:'',scope:'preference',target:active,trackable:false}],
   read:()=>checkpoint.active,commit:v=>v.enabled?checkpoint.start():checkpoint.stop(),undo(){},redo(){},locate(){}},
   ()=>suite.active===active&&current===checkpoint&&suite.page==='Apps')
  settings.apply(settings.propose({enabled:!checkpoint.active}))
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
 <button aria-expanded={opened} onclick={()=>{opened=!opened;if(opened)reload()}}>Device recovery{enabled?' · On':''}</button>
 {#if opened}
  <p>Keep the latest committed design, including measurements and prices, on this browser. The copy remains until deleted or browser data is cleared.</p>
  {#await storageRoom(navigator.storage)}
   <p>Checking available space…</p>
  {:then description}<p role="status">{description}</p>
  {:catch}<p>Site quota unavailable. Keep a separate download.</p>{/await}
  {#if current?.ready}
   <p>{entries.length} of 8 copies · {Math.ceil(entries.reduce((n,r)=>n+r.bytes,0)/1000)} kB of project data. Browser storage limits vary.</p>
   <button onclick={()=>protectedSave(()=>download(current!.exportCurrent()))}>Download current project</button>
   <p>Includes committed edits even if automatic recovery is paused. Stored copies below may be older.</p>
   <button aria-pressed={enabled} onclick={()=>enabled?run(toggle):protectedSave(toggle)}>{enabled?'Stop automatic updates':paused?'Retry last copy':'Enable for this workspace'}</button>
  {/if}
  {#if paused}<button onclick={()=>run(()=>current?.stop())}>Keep old copy and stop</button>{/if}
  {#if !suite.disk}<p>Device storage unavailable.</p>{/if}
  {#if error||current?.error}<p role="alert">{error||current?.error}</p>{/if}
  {#each entries as row}
   <div role="group" aria-label={row.app+' recovery from '+new Date(row.at).toLocaleString()}>
    <b>{suite.packages.find(p=>p.meta.id===row.app)?.meta.name??row.app} · {row.document.slice(0,8)}</b>
    <p>{new Date(row.at).toLocaleString()} · {Math.ceil(row.bytes/1000)} kB</p>
    <button disabled={suite.busy} onclick={()=>run(()=>void suite.openProject(stored(row)))}>Open a copy</button>
    <button disabled={suite.busy} onclick={()=>protectedSave(()=>download(stored(row)))}>Download stored copy</button>
    <button disabled={suite.busy} onclick={()=>run(()=>remove(row))}>Delete copy</button>
   </div>
  {:else}<p>No recovery copies yet.</p>{/each}
 {/if}
</section>
<style>
 section{margin:12px 0;padding:10px;background:white;border:1px solid #ddd;border-radius:8px;font:14px/1.45 system-ui}
 div{border-top:1px solid #ddd;margin-top:10px;padding:10px 0}
 p{margin:5px 0;color:#50545b}
 button{min-height:44px;margin:2px;padding:8px 10px;border:1px solid #ccc;border-radius:6px;background:white;color:#171717;cursor:pointer;font:inherit}
 button[aria-pressed=true]{background:#222;color:white}
 p[role=alert]{color:#962c15}
</style>
