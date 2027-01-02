<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {spec} from './model'
 import {nudge} from './pipe-edit'
 import type {Changes} from '../../sdk/studio'
 let {id,label,values,set,delta=25}:{
  id:string;label:string;values:Changes;set:(c:Changes)=>void;delta?:number
 }=$props()
 const fields=spec.sections.flatMap(g=>g.fields)
 const field=$derived(fields.find(f=>f.id===id)!)
 const value=$derived(Number(values[id]))
 function update(amount:number){set({[id]:nudge(value,amount,field.min!,field.max!)})}
 function edit(node:HTMLInputElement){
  if(node.reportValidity())set({[id]:node.valueAsNumber})
  queueMicrotask(()=>node.value=String(value))
 }
</script>
<div class="measure">
 <span>
  {#if id==='nextLength'||id==='diameter'}
   <svg aria-hidden="true" viewBox="0 0 24 24"><path d={id==='diameter'?'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M3 21L21 3':'M2 5v14M22 5v14M5 12h14M9 8l-4 4 4 4m6-8 4 4-4 4'}/></svg>
  {/if}
  {id==='nextLength'?'Length':label}
 </span>
 <div class="step">
  <button aria-label={'Decrease '+label} disabled={value<=field.min!} onclick={()=>update(-delta)}>−</button>
  <Quantity name={label} unit={field.unit}>
   <input aria-label={label+' ('+field.unit+')'} type="number" inputmode="decimal" required step="any"
   min={field.min} max={field.max} {value} onchange={e=>edit(e.currentTarget)}/>
  </Quantity>
  <button aria-label={'Increase '+label} disabled={value>=field.max!} onclick={()=>update(delta)}>+</button>
 </div>
</div>
<style>
 .measure{min-width:0;flex:1 1 132px}
 span{display:flex;gap:5px;align-items:center;font:550 12px/1.7 system-ui;margin-bottom:3px}
 svg{width:15px;height:15px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
 .measure{container-type:inline-size}
 @container(max-width:185px){
  .measure .step{grid-template-columns:1fr 1fr;gap:1px}
  .measure .step :global(.km-value){grid-row:1;grid-column:1/-1}
  .measure .step button{min-height:44px}
 }
 .step{display:grid;grid-template-columns:40px minmax(0,1fr) 40px;background:white;border:1px solid #b6bfc2;border-radius:9px}
 input,button{font:16px system-ui;background:transparent;color:#152123;min-width:0;min-height:42px;border:0;padding:1px;text-align:center;border-radius:8px}
 input{min-height:44px;appearance:textfield;width:100%;box-sizing:border-box}
 input::-webkit-inner-spin-button,input::-webkit-outer-spin-button{appearance:none}
 button{font-size:21px;cursor:pointer;background:#f0f4f4}button:disabled{opacity:.4}
</style>
