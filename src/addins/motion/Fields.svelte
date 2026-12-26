<script lang="ts">
 import type {Field,Changes} from '../../sdk/studio'
 let {fields,config,id,set,label}:{
  fields:Field[];config:Changes;id:(s:string)=>string;set:(c:Changes)=>void;label:(n:number)=>string
 }=$props()
 const partId=(v:string)=>Number(v.slice(5))-1
</script>
 {#each fields as f}
  <label>{f.label} {f.unit}
   {#if f.choices}
    <select id={id(f.id)} value={config[f.id]} onchange={e=>set({[f.id]:e.currentTarget.value})}>
     {#each f.choices as v}<option value={v}>{v.startsWith('Part ')?label(partId(v)):v}</option>{/each}
    </select>
   {:else}
    <input type="number" id={id(f.id)} step="any" min={f.min} max={f.max} value={Number(config[f.id])}
     disabled={f.id.startsWith('stop')&&config.bodyB!=='Test stop'}
     onchange={e=>{set({[f.id]:e.currentTarget.valueAsNumber});e.currentTarget.value=String(config[f.id])}}/>
   {/if}
  </label>
 {/each}
