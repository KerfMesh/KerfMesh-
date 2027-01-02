<script lang="ts">
 import {currency,designLink,whatsapp,type Snapshot} from '../design-link'
 let {build,disabled=false}:{build:()=>Promise<Snapshot>;disabled?:boolean}=$props()
 let snapshot=$state.raw<Snapshot>(),busy=$state(false),message=$state('')
 let url=$state(''),priced=$state(false),fallback=$state(false)
 async function prepare(){
  busy=true;message=''
  try{snapshot=await build()}
  catch{message='Check your design and connection, then try again.'}
  finally{busy=false}
 }
 async function create(include:boolean){
  if(!snapshot)return
  busy=true;message='';priced=include
  try{
   const origin=location.protocol==='file:'?'https://kerfmesh.com':location.origin
   url=await designLink(snapshot,include,origin)
  }catch{message='Cannot create a link. Use a current browser or try a smaller design.'}
  finally{busy=false}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(url);message='Link copied.'}
  catch{fallback=true;message='Select the link below and copy it.'}
 }
 function close(){url='';snapshot=undefined;message='';fallback=false}
</script>
<div class="km-share">
 {#if !snapshot}
  <button disabled={disabled||busy} onclick={prepare}>
   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
    <circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/>
   </svg>{busy?'Preparing…':'Share 3D design'}
  </button>
 {:else}
  <p>Anyone with the link can view and forward this snapshot. It cannot be revoked. Private rates and margins stay out.</p>
  {#if !url}
   {#if snapshot.quote}
    <button class="primary" disabled={busy} onclick={()=>create(true)}>Include quotation · {currency(snapshot.quote.total)}</button>
    <small>{snapshot.quote.business} · {snapshot.quote.scope}</small>
   {:else}<p>Only the design is available. Check quantities and missing prices before quoting.</p>{/if}
   <button disabled={busy} onclick={()=>create(false)}>Design only</button>
  {:else}
   <a class="primary" href={whatsapp(url,priced)} rel="noopener noreferrer" target="_blank">Share on WhatsApp</a>
   <div class="actions">
    <button onclick={copy}>Copy link</button>
    <a href={url} rel="noopener noreferrer" target="_blank">Preview</a>
   </div>
   <small>{priced?'Includes quotation · '+currency(snapshot.quote!.total):'Design only · no pricing'}</small>
   {#if url.length>1800}<p>Long link. If WhatsApp cuts it short, use Copy link and paste it into the chat.</p>{/if}
   {#if fallback}<a class="manual" href={url} target="_blank" rel="noreferrer">{url}</a>{/if}
  {/if}
  <button class="close" disabled={busy} onclick={close}>Close</button>
 {/if}
 {#if message}<p role="status">{message}</p>{/if}
</div>
<style>
 .km-share{display:grid;gap:8px;min-width:0;margin:8px 0;font:14px/1.45 system-ui;color:#243332;background:white;border-radius:10px;padding:8px;overflow-wrap:anywhere}
 .actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 .km-share :is(a,button){display:flex;align-items:center;justify-content:center;gap:7px;min-height:44px;min-width:0;height:auto;padding:8px 6px;border-radius:8px;background:white;border:1px solid #bccac9;color:inherit;font:600 14px/1.3 system-ui;text-align:center;text-decoration:none;white-space:normal;cursor:pointer}
 .km-share .primary{background:#143e36;color:white;border-color:#143e36}
 .km-share .close{border:0}.km-share .manual{display:block;text-align:left;user-select:all;font-weight:400}
 .km-share :is(a,button):hover{box-shadow:inset 0 0 0 1px currentColor}
 .km-share button:disabled{opacity:.55;cursor:default}p{margin:0}small{font-size:13px;text-align:center}
</style>
