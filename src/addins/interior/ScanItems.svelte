<script lang="ts">
 import CollectionPicker from './CollectionPicker.svelte'
 import {suggest} from './recognition'
 import {matchScan} from './scan-file'
 import {correctKind} from './align'
 import type {DraftRoom} from './reconstruct'
 import type {Design} from './design'
 let {doc,layout,shown,merging,replacements=$bindable(),revise,fail}:{
  doc:Design;layout:DraftRoom;shown:DraftRoom;merging:boolean;replacements:string[]
  revise:(v:DraftRoom)=>void;fail:()=>void
 }=$props()
 let matching=$state<Record<string,boolean>>({}),choosing=$state<Record<string,boolean>>({})
</script>
{#each shown.parts as part,i (part.id)}
 <div class="row"><span>{i+1} · Possible {part.kind.toLowerCase()} · {part.width} × {part.depth} m</span>
  {const match=$derived(matchScan(doc,part))}
  {#if merging&&match}
   <button aria-pressed={replacements.includes(part.id)} onclick={()=>replacements=replacements.includes(part.id)?replacements.filter(id=>id!==part.id):[...replacements,part.id]}>
    {replacements.includes(part.id)?'Skip update':'Update '+match.kind+' '+(doc.parts.indexOf(match)+1)}
   </button>
  {/if}
  <details bind:open={matching[part.id]}>
   <summary>Match by size</summary>
   {#if matching[part.id]}
   {#await suggest(part)}
    <span>Comparing dimensions…</span>
   {:then options}
    <p>Check the type and facing direction. Size alone cannot identify an object. Measured dimensions stay unchanged.</p>
    {#each options as choice}
     <button onclick={()=>{try{revise(correctKind(doc,layout,part.id,choice.kind,choice.turn))}catch{fail()}}}>
      {choice.kind} · max difference {choice.maxMm} mm{choice.turn?' · turn 90°':''}
     </button>
    {:else}<span>No close alternatives. Use Correct type.</span>{/each}
   {:catch}<span>Suggestions unavailable. Use Correct type.</span>{/await}
   {/if}
  </details>
  <details><summary>Correct type</summary>
   {#each ['Object','Chair','Sofa','Table','Cabinet','Bench','Planter'] as kind}
    <button disabled={part.kind===kind} onclick={()=>{try{revise(correctKind(doc,layout,part.id,kind))}catch{fail()}}}>{kind}</button>
   {/each}
   <details bind:open={choosing[part.id]}><summary>More furniture</summary>
    {#if choosing[part.id]}
     <CollectionPicker>
      {#snippet tile(id:string)}
       <button disabled={part.kind===id} onclick={()=>{try{revise(correctKind(doc,layout,part.id,id))}catch{fail()}}}>{id}</button>
      {/snippet}
     </CollectionPicker>
    {/if}
   </details>
  </details>
  <button onclick={()=>revise({...layout,parts:layout.parts.filter(p=>p.id!==part.id)})}>Remove</button></div>
{/each}
<style>
 .row{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap;margin-top:10px;font-size:13px}
 button{justify-content:center;border:1px solid #d7d7d7;min-height:44px;padding:8px 13px;flex-shrink:0}
 button[aria-pressed=true]{background:#226859;color:white}
 summary{cursor:pointer;min-height:44px;line-height:44px}
 details{max-width:100%}button{white-space:normal;max-width:100%}
</style>
