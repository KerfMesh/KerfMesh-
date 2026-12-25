<script lang="ts">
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
 <span>{label} ({field.unit})</span>
 <div class="step">
  <button aria-label={'Decrease '+label} disabled={value<=field.min!} onclick={()=>update(-delta)}>−</button>
  <input aria-label={label+' ('+field.unit+')'} type="number" inputmode="decimal" required step="any"
   min={field.min} max={field.max} {value} onchange={e=>edit(e.currentTarget)}/>
  <button aria-label={'Increase '+label} disabled={value>=field.max!} onclick={()=>update(delta)}>+</button>
 </div>
</div>
<style>
 .measure{min-width:0;flex:1 1 132px}
 span{font:550 12px/1.7 system-ui}
 .step{display:grid;grid-template-columns:40px minmax(0,1fr) 40px;background:white;border:1px solid #b6bfc2;border-radius:9px}
 input,button{font:16px system-ui;background:transparent;color:#152123;min-width:0;min-height:42px;border:0;padding:1px;text-align:center;border-radius:8px}
 input{appearance:textfield;width:100%;box-sizing:border-box}
 input::-webkit-inner-spin-button,input::-webkit-outer-spin-button{appearance:none}
 button{font-size:21px;cursor:pointer;background:#f0f4f4}button:disabled{opacity:.4}
</style>
