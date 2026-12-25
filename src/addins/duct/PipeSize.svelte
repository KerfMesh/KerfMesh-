<script lang="ts">
 import {shapes} from './pipe-edit'
 import type {Changes} from '../../sdk/studio'
 import SizeInput from './SizeInput.svelte'
 let {values,set}:{values:Changes;set:(c:Changes)=>void}=$props()
</script>
<div class="pipe">
 <div class="heading"><b>Pipe shape</b><small>{values.profile==='Round pipe'?'Purchased pipe':'Sheet duct'} · whole run</small></div>
 <div role="group" aria-label="Pipe shape" class="shapes">
  {#each shapes as shape}
   <button aria-pressed={values.profile===shape.id} onclick={()=>set({profile:shape.id})}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={shape.path}/></svg>
    {shape.label}
   </button>
  {/each}
 </div>
 <div class="dimensions">
  {#if String(values.profile).startsWith('Round')}
   <SizeInput id="diameter" label="Diameter" {values} {set}/>
  {:else}
   <SizeInput id="ductWidth" label={values.profile==='Square sheet'?'Side':'Width'} {values} {set}/>
   {#if values.profile==='Rectangular sheet'}
    <SizeInput id="ductHeight" label="Height" {values} {set}/>
   {/if}
  {/if}
 </div>
</div>
<style>
 .pipe{display:grid;gap:6px;grid-template-columns:minmax(0,1fr);font:14px system-ui;color:#192326}
 .heading,.dimensions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between}
 small{color:#566061;font:12px system-ui}
 .shapes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
 button{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;cursor:pointer;padding:6px 1px;border:1px solid #c4cdce;border-radius:9px;color:#172124;background:white;font:550 13px/1.2 system-ui}
 button[aria-pressed=true]{background:#162123;color:#fff;border-color:#162123}
 svg{width:25px;height:25px;fill:none;stroke:currentColor;stroke-width:1.6}
 @media(max-width:480px){button{font-size:11px}}
 @media(max-width:355px){.shapes{grid-template-columns:repeat(2,minmax(0,1fr))}button{flex-direction:row;min-height:44px}}
</style>
