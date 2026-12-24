<script lang="ts">
 import {items,type Kind} from './design'
 import CollectionPicker from './CollectionPicker.svelte'
 let {selected,swap,thumbnail,disabled}:{selected:Kind;swap:(id:Kind)=>void;thumbnail:(id:string)=>string|undefined;disabled:boolean}=$props()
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
<CollectionPicker {tile}/>
<style>
 .tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:6px 0}
 button{flex-direction:column;justify-content:center;font-size:12px;padding:4px;min-height:53px;overflow-wrap:anywhere;border:1px solid #dededc}
 img{width:54px;height:36px;object-fit:contain}
</style>
