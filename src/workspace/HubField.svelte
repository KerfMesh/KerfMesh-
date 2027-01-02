<script lang="ts">
 import Quantity from '../sdk/ui/Quantity.svelte'
 import type {Field,Inputs,Value} from '../sdk/studio'
 import Icon from '../sdk/ui/Glyph.svelte'

 let {field,live,value,usage,showUsage,edit,pin,locate}:{
   field:Field; live:Value; value:Value; usage:ReturnType<Inputs['usage']>; showUsage:boolean
   edit:(id:string,v:Value)=>void; pin:()=>void; locate:()=>void
 }=$props()
 const id=$derived('km-'+field.id)
 const path=$derived(field.path.join(' / '))
 const count=$derived(usage.count+(usage.count===1?' use':' uses'))
</script>
<div class={['field',{changed:value!==live}]}>
 <label for={id} title={path+' · '+count}>
  {field.label}
  {#if field.link}<small>Linked</small>{/if}
  {#if usage.count&&showUsage}<small>{count}</small>{/if}
 </label>
 <div class="editor">
  {#if field.type==='choice'}
   <select {id} disabled={field.readonly} value={String(value)} title={String(value)}
    onchange={e=>edit(field.id,e.currentTarget.value)}>
    {#each field.choices??[] as option}<option>{option}</option>{/each}
   </select>
   <Icon name="down" size={15}/>
  {:else if field.type==='boolean'}
   <input {id} disabled={field.readonly} type="checkbox" role="switch" aria-checked={!!value}
    checked={!!value} onchange={e=>edit(field.id,e.currentTarget.checked)}/>
  {:else}
   {#if field.type==='number'}
    <Quantity name={field.label} unit={field.unit} disabled={field.readonly}>
     <input {id} disabled={field.readonly} type="number" inputmode={field.step===1?'numeric':'decimal'}
      aria-label={field.label+(field.unit?' ('+field.unit+')':'')} value={Number(value)}
      step={field.step??'any'} min={field.min} max={field.max} oninput={e=>edit(field.id,e.currentTarget.valueAsNumber)}/>
    </Quantity>
   {:else}
    <input {id} disabled={field.readonly} type="text" value={String(value)} oninput={e=>edit(field.id,e.currentTarget.value)}/>
   {/if}
  {/if}
 </div>
 <button class="icon pin" title={(usage.pin?'Unpin ':'Pin ')+field.label} aria-label={'Pin '+field.label+' · '+path}
  aria-pressed={usage.pin} onclick={pin}><Icon name="pin"/></button>
 <button class="icon" title={'Locate '+field.label} aria-label={'Locate '+field.label+' · '+path}
  onclick={locate}><Icon name="locate"/></button>
</div>
