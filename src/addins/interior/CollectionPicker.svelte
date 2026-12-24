<script lang="ts">
 import {collection} from './stock'
 import type {Snippet} from 'svelte'
 let {tile}:{tile:Snippet<[string]>}=$props()
 const more=collection()
 let current=$state(''),start=$state(0)
 function choose(category:string){
  current=current===category?'':category
  start=0
 }
</script>
{#await more}
 <p role="status">Opening components…</p>
{:then all}
 {#each [...new Set(all.map(i=>i.category))] as category}
  {const group=$derived(all.filter(item=>item.category===category))}
  <button class="category" aria-expanded={category===current} onclick={()=>choose(category)}>
   {category}<span>{group.length} {category===current?'−':'+'}</span>
  </button>
  {#if category===current}
   {#if group.length>12}
    <div class="pages">
     <button disabled={!start} onclick={()=>start-=12}>Previous</button>
     <small aria-live="polite">{start+1}–{Math.min(start+12,group.length)} / {group.length}</small>
     <button disabled={start+12>=group.length} onclick={()=>start+=12}>Next</button>
    </div>
   {/if}
   <div class="choices">{#each group.slice(start,start+12) as item (item.id)}{@render tile(item.id)}{/each}</div>
  {/if}
 {/each}
{:catch}<p>Collection unavailable. Close and reopen to retry.</p>{/await}
<style>
 .choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-block:6px}
 .category,.pages{display:flex;width:100%;align-items:center;justify-content:space-between;gap:5px}
 .category{min-height:44px;border-bottom:1px solid #8885;font-weight:600}
 .pages button{font-size:13px;min-height:44px}
</style>
