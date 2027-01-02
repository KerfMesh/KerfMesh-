<script lang="ts">
 import type {Snippet} from 'svelte'
 import {untrack} from 'svelte'
 import {editor} from './quantity'
 let {children,name,unit,value=$bindable(),delta,edit,commit}:{
  children:Snippet;name:string;unit:string;value?:number|string;delta?:number
  edit?:(input:HTMLInputElement)=>void;commit?:(input:HTMLInputElement)=>void
 }=$props()

 function mount(wrap:HTMLElement){
  const field=wrap.querySelector('input')!
  const amount=document.createElement('input')
  amount.type='number'
  const {state,labels}=editor(wrap,field,amount,name,unit)
  function constraints(){
   amount.min=field.min
   amount.max=field.max
   amount.step=field.step||'any'
   amount.required=field.required
  }
  function sync(){
   constraints()
   amount.value=String(value??'')
   state.show()
  }
  $effect(()=>{
   const next=value
   const reset=state.base!==unit||state.name!==name
   if(reset){
    state.name=name
    labels(unit)
   }
   state.delta=delta
   if(reset||String(next??'')!==amount.value)untrack(sync)
  })
  state.beforeStep=constraints
  sync()
  amount.oninput=()=>{
   if(edit)edit(amount)
   else if(!commit)value=amount.value===''?undefined:amount.valueAsNumber
  }
  function change(){
   if(commit){
    const submitted=amount.value
    if(field.reportValidity())commit(amount)
    // A descriptor may reject or normalize the submitted edit.
    queueMicrotask(()=>{
     if(field.isConnected&&(String(value??'')!==submitted||!field.validity.valid))sync()
    })
   }
  }
  field.addEventListener('input',constraints,true)
  field.addEventListener('change',change)
  field.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&commit){e.preventDefault();field.blur()}
  })
 }
</script>
<span class="km-value" {@attach el=>untrack(()=>mount(el))}>{@render children()}</span>
