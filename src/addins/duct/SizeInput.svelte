<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {spec} from './model'
 import type {Changes} from '../../sdk/studio'
 let {id,label,values,set,delta=25}:{
  id:string;label:string;values:Changes;set:(c:Changes)=>void;delta?:number
 }=$props()
 const fields=spec.sections.flatMap(g=>g.fields)
 const field=$derived(fields.find(f=>f.id===id)!)
 const value=$derived(Number(values[id]))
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
 <div class="size">
  <Quantity {delta} name={label} unit={field.unit} {value} commit={node=>edit(node)}>
   <input aria-label={label+' ('+field.unit+')'} type="text" role="spinbutton" inputmode="decimal" required step="any"
   min={field.min} max={field.max}/>
  </Quantity>
 </div>
</div>
<style>
 .measure{min-width:0;flex:1 1 132px}
 span{display:flex;gap:5px;align-items:center;font:550 12px/1.7 system-ui;margin-bottom:3px}
 svg{width:15px;height:15px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
 .size{min-width:0}
 input{font:16px system-ui;background:white;color:#152123;min-width:0;height:44px;border:1px solid #b6bfc2;padding:1px;width:100%;box-sizing:border-box}
</style>
