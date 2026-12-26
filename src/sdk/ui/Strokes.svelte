<script lang="ts">
 import {strokeFields,strokeTargets,strokeValues} from '../linkage/stroke-fields'
 import type {Sweep,Strokes} from '../assembly-motion'
 import type {Changes} from '../studio'
 let {controls,config,prefix,busy,problem,set,solve}:{
  controls:NonNullable<Sweep['controls']>;config:Changes;prefix:string;busy:boolean;problem:string
  set:(changes:Changes)=>void;solve:(targets:Strokes)=>void
 }=$props()
 const fields=$derived(strokeFields(controls.rods))
 const draft=$derived(strokeTargets(config))
 const changed=$derived(draft.some((v,i)=>Math.abs(v-controls.strokes[i])>1e-12))
 function zero(){set(strokeValues([0,0,0]));solve([0,0,0])}
 function change(e:Event,id:string){
  e.stopPropagation()
  const input=e.currentTarget as HTMLInputElement
  set({[id]:input.valueAsNumber})
  input.value=String(config[id])
 }
</script>
<div role="group" aria-label="Swashplate actuators" class="stroke">
 <div class="stroke-title">Stroke · ±5 mm <b>{controls.tilt.toFixed(2)}° tilt</b></div>
 <div class="stroke-fields">
  {#each fields as f,i}
   <div class="stroke-field">{'ABC'[i]} · #{controls.rods[i]+1}
    <input type="number" min="-5" max="5" step="any" disabled={busy} aria-label={f.label} id={prefix+'-'+f.id}
     value={Number(config[f.id])} oninput={e=>e.stopPropagation()} onchange={e=>change(e,f.id)}/>
   </div>
  {/each}
 </div>
 <div class="stroke-actions">
  <button type="button" disabled={busy} onclick={zero}>Zero</button>
  <button type="button" disabled={busy||!changed} onclick={()=>solve(draft)}>{busy?'Solving…':'Set strokes'}</button>
 </div>
 <div aria-live="polite">Active {controls.strokes.map(x=>Number((x*1000).toFixed(3))).join(' / ')} mm</div>
 {#if problem}<p role="alert">{problem}</p>{/if}
</div>
<style>
 .stroke{padding:10px 0;border-block:1px solid #858e9f55;margin:10px 0;font-size:12px;font-variant-numeric:tabular-nums}
 .stroke-title,.stroke-actions,.stroke-fields{display:flex;gap:6px;justify-content:space-between;align-items:center;margin-bottom:8px}
 .stroke .stroke-field{display:grid;gap:5px;flex:1;min-width:0;font-size:12px;white-space:nowrap}
 .stroke input,.stroke button{box-sizing:border-box;min-width:0;min-height:38px;border-radius:7px;color:inherit;background:#8895ad20;border:1px solid #8992a055;padding:5px;text-align:center}
 .stroke input{width:100%;font-size:16px}
 .stroke button{flex:1;font:inherit}
 .stroke button+button{flex:2;background:#eef1f6;color:#161b23;font-weight:600}
 .stroke button:disabled{opacity:.55}
 .stroke p{line-height:1.45;color:#ffcb95;margin:6px 0}
</style>
