<script lang="ts">
 import {items,type Kind} from './design'
 import {collection} from './stock'
 let {selected,swap,thumbnail,disabled}:{selected:Kind;swap:(id:Kind)=>void;thumbnail:(id:string)=>string|undefined;disabled:boolean}=$props()
 const more=collection()
 const expanded=$state<Record<string,boolean>>({})
</script>
{#snippet tile(id:string)}
 {#if id!==selected}
  {const img=$derived(thumbnail(id))}
  <button {disabled} onclick={()=>swap(id as Kind)} aria-label={'Replace with '+id}>
   {#if img}<img alt="" src={img}/>{/if}{id}
  </button>
 {/if}
{/snippet}
<div class="tiles">{#each items as i}{@render tile(i.id)}{/each}</div>
{#await more then all}
 {#each [...new Set(all.map(i=>i.category))] as category}
  <details bind:open={expanded[category]}>
   <summary>{category}</summary>
   {#if expanded[category]}<div class="tiles">{#each all.filter(i=>i.category===category) as item}{@render tile(item.id)}{/each}</div>{/if}
  </details>
 {/each}
{:catch}<p>More components unavailable. Reopen Replace to retry.</p>{/await}
<style>
 .tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:6px 0}
 .tiles button{flex-direction:column;justify-content:center;font-size:12px;padding:4px;min-height:53px;overflow-wrap:anywhere;border:1px solid #dededc}
 img{width:54px;height:36px;object-fit:contain}
 summary{font-weight:550;padding:13px 4px;cursor:pointer;border-bottom:1px solid #dededc}
</style>
