<script lang="ts">
 import Quantity from '../sdk/ui/Quantity.svelte'
 import type {Inputs,Value} from '../sdk/studio'
 import {untrack} from 'svelte'
 let {registry,close,cancel}:{registry:Inputs;close:()=>void;cancel:()=>void}=$props()
 const rows=untrack(()=>registry.view('All inputs'))
 const draft=$state(untrack(()=>registry.propose(Object.fromEntries(rows.filter(r=>!r.field.readonly).map(r=>[r.field.id,r.value])))))
 let failure=$state('')
 function edit(id:string,value:Value){failure='';draft.changes[id]=value}
 function preview(){
  try{registry.apply(draft);close()}catch(e){failure=(e as Error).message}
 }
</script>
<form onsubmit={e=>{e.preventDefault();preview()}}>
 {#each rows as {field:f,value}}
  <label>{f.label}
   {#if f.type==='choice'}
    <select disabled={f.readonly} value={String(draft.changes[f.id]??value)} onchange={e=>edit(f.id,e.currentTarget.value)}>
     {#each f.choices??[] as option}<option>{option}</option>{/each}
    </select>
   {:else if f.type==='boolean'}
    <input disabled={f.readonly} type="checkbox" checked={!!(draft.changes[f.id]??value)} onchange={e=>edit(f.id,e.currentTarget.checked)}/>
   {:else if f.type==='number'}
    <Quantity name={f.label} unit={f.unit} value={Number(draft.changes[f.id]??value)} edit={node=>edit(f.id,node.valueAsNumber)}>
      <input type="text" role="spinbutton" inputmode="decimal" required disabled={f.readonly} aria-label={f.label} min={f.min} max={f.max} step={f.step??'any'}/>
    </Quantity>
   {:else}
    <input required disabled={f.readonly} type="text"
      value={String(draft.changes[f.id]??value)} oninput={e=>edit(f.id,e.currentTarget.value)}/>
   {/if}
  </label>
 {/each}
 {#if failure}<p role="alert">{failure}</p>{/if}
 <button type="submit">Preview changes</button>
 <button type="button" onclick={cancel}>Cancel</button>
</form>
<style>
 form{margin-top:12px;border-top:1px solid #ddd;padding-top:6px}
 label{display:flex;align-items:center;justify-content:space-between;gap:4px;flex-wrap:wrap;margin:7px 0}
 input,select,button{padding:8px;border-radius:6px;border:1px solid #ddd;background:white;font:14px system-ui;color:#242424;max-width:100%;box-sizing:border-box}
 input{--km-input-height:calc(1lh + 18px)}
 input,select,label :global(.km-value){width:105px}
 button{cursor:pointer;margin:4px 0}
 button[type=submit]{background:#191a1c;color:white}
 p{color:#923523}
</style>
