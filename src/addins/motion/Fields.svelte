<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import type {Field,Changes} from '../../sdk/studio'
 let {fields,config,id,set,label}:{
  fields:Field[];config:Changes;id:(s:string)=>string;set:(c:Changes)=>void;label:(n:number)=>string
 }=$props()
 const partId=(v:string)=>Number(v.slice(5))-1
</script>
 {#each fields as f}
  <label>{f.label}
   {#if f.choices}
    <select id={id(f.id)} value={config[f.id]} onchange={e=>set({[f.id]:e.currentTarget.value})}>
     {#each f.choices as v}<option value={v}>{v.startsWith('Part ')?label(partId(v)):v}</option>{/each}
    </select>
   {:else}
    <Quantity name={f.label} unit={f.unit} value={Number(config[f.id])} commit={node=>set({[f.id]:node.valueAsNumber})}>
      <input type="text" role="spinbutton" inputmode="decimal" aria-label={f.label} id={id(f.id)} step="any" min={f.min} max={f.max}
     disabled={f.id.startsWith('stop')&&config.bodyB!=='Test stop'}/>
    </Quantity>
   {/if}
  </label>
 {/each}
