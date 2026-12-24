<script lang="ts">
 import type {Catalog,Definition,Provider} from '../studio'
 import {trackPlacement} from '../drag'
 let {catalog,entries,images,open,more=0,disabled=false}:{
  catalog:Catalog
  entries:{provider:Provider;item:Definition}[]
  images:Record<string,string>
  open:()=>void
  more?:number
  disabled?:boolean
 }=$props()
</script>
<div class="tray" role="navigation" aria-label="Components">
 <button class="browse" aria-label="Library" title="Browse component library" onclick={open}>
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
   <rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/>
   <rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 17.5h7M17.5 14v7"/>
  </svg>Library{#if more}<small>+{more}</small>{/if}
 </button>
 {#each entries as {provider,item}}
  {const url=$derived(images[provider.id+'/'+item.id])}
  <button class="piece" {disabled} title={item.name+' · '+item.description+(provider.drag?' · Drag to place':'')}
   aria-label={'Preview '+item.name} onpointerdown={e=>trackPlacement(e,catalog,provider,item)}
   onclick={()=>catalog.preview(provider,item)}>
   {#if url}<img draggable="false" alt="" src={url}/>{:else}<span>{item.symbol}</span>{/if}
   {item.name}
  </button>
 {/each}
</div>
<style>
 .tray{flex:none;display:flex;flex-direction:column;gap:8px;padding:14px 10px;width:105px;overflow:auto;background:#fff;border-right:1px solid #dededc}
 .tray button.piece, .tray button.browse{flex:none;display:flex;flex-direction:column;gap:3px;border-radius:10px;padding:6px 0 8px;font-size:12px;font-weight:560;touch-action:none;user-select:none;-webkit-touch-callout:none}
 .tray button.browse{background:#222326;color:white;padding:10px 0;touch-action:auto}
 .browse small{font-size:11px;color:inherit;line-height:1}
 .tray button.browse:enabled:hover{background:#444}
 .tray button.piece{background:#f6f5f2;border:1px solid #ecebe8;cursor:grab}
 .tray button.piece:enabled:hover{border-color:#b0aea8;background:#f0efeb}
 .tray button.piece:active{cursor:grabbing}
 img,span{height:clamp(34px,7vh,56px);width:100%;object-fit:contain;filter:drop-shadow(0 3px 2px #48332123);pointer-events:none}
 span{font-size:24px;display:grid;place-items:center}
 @media(max-width:900px){
  .tray{width:100%;flex-direction:row;border:0;border-top:1px solid #dededc;padding:8px;gap:5px}
  .tray button.piece, .tray button.browse{flex:1 0 44px;min-width:0;padding:4px 0 6px;font-size:clamp(10px,2.8vw,12px);gap:1px}
  img,span{height:clamp(31px,5vh,46px);min-width:0;width:100%}
  .tray button.browse{gap:2px}
 }
 @media(max-height:520px) and (orientation:landscape){
  .tray{flex-direction:column;width:68px;padding:4px}
  .tray button.piece{font-size:10px;flex-basis:43px;padding:1px 0}
  img,span{height:26px}
 }
 @media print{.tray{display:none}}
</style>
