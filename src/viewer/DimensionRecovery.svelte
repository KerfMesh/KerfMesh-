<script lang="ts">
 import {saveAccess} from './save-access'
  import { onDestroy,untrack } from 'svelte'
  import type { Part,SavedDimension } from '../sdk'
  import { dimensionBackup } from './dimension-backup'
  let {parts,rows,shown,busy,restore}:{
    parts:readonly Part[];rows:SavedDimension[];shown:boolean;busy:boolean;restore:(items:SavedDimension[])=>void
  }=$props()
  const lifetime=new AbortController()
  onDestroy(()=>lifetime.abort())
  let backup=$state.raw<Awaited<ReturnType<typeof dimensionBackup>>>()
  let enabled=$state(false),pending=$state(false),exists=$state(false)
  let status=$state(''),error=$state('')
  const permit=saveAccess(()=>{enabled=false})
  function failed(e:unknown) {
    enabled=false
    status=''
    error=e instanceof Error && !(e instanceof DOMException)?e.message:'Local storage unavailable or full. Save JSON instead.'
  }
  async function load() {
    if (enabled || pending) return
    pending=true
    error=status=''
    backup=undefined
    try {
      backup=await dimensionBackup(localStorage,parts,lifetime.signal)
      exists=backup.exists()
    } catch(e) {failed(e)}
    finally {pending=false}
  }
  async function recover() {
    if (!backup || busy || pending) return
    const original=rows
    pending=true
    try {
      const saved=await backup.read()
      if (!shown || busy || rows!==original || lifetime.signal.aborted) return
      restore(saved)
      error=''
    } catch(e) {failed(e)}
    finally {pending=false}
  }
  function remove() {
    try {
      backup?.clear()
      exists=false
      error=''
      status='Local copy deleted.'
    } catch(e) {failed(e)}
  }
  $effect(()=>{
    const current=rows
    if (enabled && backup) untrack(()=>{
      try {
        backup!.save(current)
        exists=backup!.exists()
        error=''
        status=current.length?'Saved '+current.length+' on this browser.':exists?'Last nonempty copy retained.':'Waiting for a saved dimension.'
      } catch(e) {failed(e)}
    })
  })
</script>

{#if shown}
  <details ontoggle={e=>{if(e.currentTarget.open)void load()}}>
    <summary>Local recovery · {enabled?'Autosave on':'Autosave off'}</summary>
    <p>Keep the last nonempty dimension list, including notes and hidden labels, in this browser. Reopen the same geometry to restore it. Autosave runs for this open document only.</p>
    {#if pending}<p role="status">Checking local copy…</p>
    {:else if backup}
      <div>
        {#if enabled}
          <button onclick={()=>{enabled=false;status='Autosave stopped. Local copy retained.'}}>Stop autosave</button>
        {:else}
          {#if exists}
            <button disabled={busy} onclick={recover}>Restore list</button>
            <button disabled={busy} onclick={remove}>Delete local copy</button>
          {/if}
          <button disabled={busy} onclick={()=>permit(()=>enabled=true)}>{exists && rows.length?'Replace copy and autosave':'Enable autosave'}</button>
        {/if}
      </div>
    {/if}
    {#if status}<p role="status">{status}</p>{/if}
  </details>
  {#if error}<p role="alert">{error}</p>{/if}
{/if}
<style>
  details { border-top:1px solid var(--line); padding-top:10px; font-size:13px }
  summary { cursor:pointer; font-weight:600 }
  p { font-size:12px; line-height:1.45; color:var(--muted) }
  div { display:flex; gap:4px; flex-wrap:wrap }
  button { font-size:12px; padding:8px; border:1px solid var(--line) }
</style>
