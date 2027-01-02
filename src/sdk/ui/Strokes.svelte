<script lang="ts">
 import Quantity from './Quantity.svelte'
 import {circuitFields,strokeFields,strokeTargets,strokeValues} from '../linkage/stroke-fields'
 import type {Sweep,Strokes} from '../assembly-motion'
 import type {Changes} from '../studio'
 let {controls,config,prefix,busy,problem,set,solve,forces,progress}:{
  forces?:number[];progress?:number
  controls:NonNullable<Sweep['controls']>;config:Changes;prefix:string;busy:boolean;problem:string
  set:(changes:Changes)=>void;solve:(targets:Strokes)=>void
 }=$props()
 const fields=$derived(strokeFields(controls.rods))
 const draft=$derived(strokeTargets(config))
 const changed=$derived(draft.some((v,i)=>Math.abs(v-controls.strokes[i])>1e-12))
 function zero(){set(strokeValues([0,0,0]));solve([0,0,0])}

</script>
<div role="group" aria-label="Swashplate actuators" class="stroke">
 <div class="stroke-title">Stroke · ±5 mm <b>{controls.tilt.toFixed(2)}° tilt</b></div>
 <div class="stroke-fields">
  {#each fields as f,i}
   <div class="stroke-field">{'ABC'[i]} · #{controls.rods[i]+1}
    <Quantity name={f.label} unit="mm" value={Number(config[f.id])} commit={node=>set({[f.id]:node.valueAsNumber})}>
      <input type="text" role="spinbutton" inputmode="decimal" min="-5" max="5" step="any" disabled={busy} aria-label={f.label} id={prefix+'-'+f.id}/>
    </Quantity>
   </div>
  {/each}
 </div>
 <div class="stroke-actions">
  <button type="button" disabled={busy} onclick={zero}>Zero</button>
  <button type="button" disabled={busy||!changed} onclick={()=>solve(draft)}>{progress!==undefined?Math.round(progress*100)+'% travel':busy?'Solving…':'Set strokes'}</button>
 </div>
 {#if progress!==undefined}<progress aria-label="Stroke travel" max="1" value={progress}></progress>{/if}
 <div>Active {controls.strokes.map(x=>Number((x*1000).toFixed(3))).join(' / ')} mm</div>
 <details>
  <summary>Hydraulics &amp; forces</summary>
  <div class="stroke-fields">
   {#each circuitFields() as f}
    <div class="stroke-field">{f.label}
     <Quantity name={f.label} unit={f.unit} value={Number(config[f.id])} commit={node=>set({[f.id]:node.valueAsNumber})}>
       <input type="text" role="spinbutton" inputmode="decimal" min={f.min} max={f.max} step="any" disabled={busy} aria-label={f.label} id={prefix+'-'+f.id}/>
     </Quantity>
    </div>
   {/each}
  </div>
  {#if forces}
   <div class="stroke-title"><b>Leg</b><b>Force · N</b><b>Δp · bar</b></div>
   {#each forces as force,i}
    <div class="stroke-title"><span>{'ABC'[i]}</span><span>{Number(force.toPrecision(3))}</span><span>{Number((10*force/Number(config.areaMm2)).toPrecision(3))}</span></div>
   {/each}
  {:else}<p>Remove the external force to estimate leg loads.</p>{/if}
  {#if forces&&Number(config.pressureBar)>0&&forces.some(f=>Math.abs(f)*10/Number(config.areaMm2)>Number(config.pressureBar))}
   <p role="alert">Holding demand exceeds the pressure limit. Strokes remain locked.</p>
  {/if}
  <small>Example settings. Ideal piston force and pressure difference. Positive means extension. Limit 0 disables the cutoff. An overload locks all three strokes. No leakage model. Shaft pause holds its angle during travel.</small>
 </details>
 {#if problem}<p role="alert">{problem}</p>{/if}
</div>
<style>
 .stroke{padding:10px 0;border-block:1px solid #858e9f55;margin:10px 0;font-size:12px;font-variant-numeric:tabular-nums}
 .stroke-title,.stroke-actions,.stroke-fields{display:flex;gap:6px;justify-content:space-between;align-items:center;margin-bottom:8px}
 .stroke .stroke-field{display:grid;gap:5px;flex:1;min-width:0;font-size:12px;white-space:nowrap}
 .stroke input,.stroke button{box-sizing:border-box;min-width:0;min-height:38px;border-radius:7px;color:inherit;background:#8895ad20;border:1px solid #8992a055;padding:5px;text-align:center}
 .stroke input{--km-input-height:38px;width:100%;font-size:16px}
 .stroke button{flex:1;font:inherit}
 .stroke button+button{flex:2;background:#eef1f6;color:#161b23;font-weight:600}
 .stroke button:disabled{opacity:.55}
 .stroke summary{cursor:pointer;padding:10px 0 4px}
 .stroke progress{width:100%;accent-color:#88dec6}
 .stroke details{line-height:1.45}
 .stroke details .stroke-title{display:grid;grid-template-columns:1fr 2fr 2fr;text-align:right}
 .stroke details .stroke-title>:first-child{text-align:left}
 .stroke small{font-size:11px;white-space:normal}
 .stroke p{line-height:1.45;color:#ffcb95;margin:6px 0}
</style>
