<script lang="ts">
 import type {Studio,Changes} from '../../sdk/studio'
 import type {V} from './model'
 import type {Site} from './site-plan'
 let {studio,v,site,set}:{studio:Studio;v:V;site?:Site;set:(c:Changes)=>void}=$props()
 let open=$state(false)
</script>
<div class="wrap">
 <button class="toggle" aria-expanded={open} onclick={()=>open=!open}>
  <span>{site?'Quote this drawing':'Quick price'}</span><span>{open?'Close':'Review & share'}</span>
 </button>
 {#if open}
  {#await import('./QuotePanel.svelte')}
   <p role="status">Preparing quote…</p>
  {:then component}
   <component.default {studio} {v} {site} {set}/>
  {:catch}
   <p role="alert">Quote unavailable. Check your connection and reopen.</p>
  {/await}
 {/if}
</div>
<style>
 .wrap{background:white;border:1px solid #cadad6;border-radius:10px;min-width:0}
 .wrap:has(button[aria-expanded=true]){padding:0 12px 12px}
 .toggle{cursor:pointer;width:100%;min-height:46px;border-radius:9px;padding:10px 12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;background:#e8f5f1;border:0;color:#16483f;font:600 14px system-ui}
 .toggle[aria-expanded=true]{background:white;padding-inline:0}
 .toggle span+span{font-weight:500}
</style>
