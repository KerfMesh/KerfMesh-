<script lang="ts">
 import {saveAccess} from './save-access'
 import {onDestroy} from 'svelte'
 import {download} from './destination'
 import {storage,archive,type Copy,type Source} from './checkpoint'
 let {source,snapshot,restore}:{source?:File;snapshot:()=>Source|undefined;restore:(f:File)=>void}=$props()
 let rows=$state.raw<Copy[]>([]),note=$state(''),saving=$state(false),watching=$state(false)
 let timer:ReturnType<typeof setInterval>,ctl:AbortController|undefined,slot=$state(''),last=''
 function stop(){
  clearInterval(timer);ctl?.abort();ctl=undefined;watching=saving=false;note=''
 }
 $effect(()=>{void source;return stop})
 onDestroy(stop)
 const permit=saveAccess(stop)
 async function refresh(){
  try{rows=await storage('list')}catch{note='Recovery requires local browser storage.'}
 }
 const stale=(signal:AbortSignal,file:File)=>signal.aborted||snapshot()?.source!==file
 async function write(ctl:AbortController,file:File){
  if(saving)return
  const d=snapshot()
  if(!d||stale(ctl.signal,file))return
  saving=true
  try{
   const stamp=JSON.stringify([d.state,d.rows])
   if(stamp===last)return
   const data=await archive(d,ctl.signal)
   if(stale(ctl.signal,file))return
   await storage('save',slot,data,ctl.signal)
   if(stale(ctl.signal,file))return
   last=stamp;note='Saved locally at '+new Date().toLocaleTimeString()
   await refresh()
  }catch(e){
   if(!ctl.signal.aborted){stop();note='Autosave paused. '+(e as Error).message}
  }finally{if(!ctl.signal.aborted)saving=false}
 }
 function start(){
  const file=source
  if(!file)return
  stop();slot=crypto.randomUUID();last='';watching=true
  const request=ctl=new AbortController()
  timer=setInterval(()=>void write(request,file),15000)
  void write(request,file)
 }
 function fileFor(row:Copy){return new File([row.archive],'Recovered.km',{type:'application/octet-stream'})}
 async function remove(id:string){
  if(!confirm('Remove this local recovery copy? Downloaded files are unchanged.'))return
  try{await storage('remove',id);await refresh()}catch{note='Could not remove the local copy.'}
 }
</script>
<details ontoggle={e=>{if(e.currentTarget.open)void refresh()}}>
 <summary>Viewer recovery {watching?'· on':''}</summary>
 <p>Opt in per imported file. Saves source files, visibility, dimensions, materials and saved motion on this device every 15 seconds when changed. Other users of this browser profile may see them. Keep a separate download.</p>
 {#if watching}<button onclick={stop}>Stop autosave</button>
 {:else if source}<button onclick={()=>permit(start)}>Start local autosave</button>
 {:else}<p>Open a local file to start autosave.</p>{/if}
 <p role="status">{saving?'Saving…':note}</p>
 {#each rows as row}
  <p>{new Date(row.at).toLocaleString()} · {Math.ceil(row.archive.size/1024)} KiB</p>
  <button onclick={()=>restore(fileFor(row))}>Open copy</button>
  <button onclick={()=>permit(()=>download(fileFor(row)))}>Download copy</button>
  <button disabled={watching&&slot===row.id} onclick={()=>remove(row.id)}>Remove copy</button>
 {/each}
</details>
<style>details{margin:14px 0}summary{cursor:pointer;font-weight:600}button{font:inherit;color:inherit;background:var(--canvas);border:1px solid var(--line);border-radius:6px;padding:8px;cursor:pointer}</style>
