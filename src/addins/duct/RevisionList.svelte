<script lang="ts">
 import {requestSave,type Studio} from '../../sdk/studio'
 import {compare,type Revision} from './revisions'
 import {money,quantity,quote} from './quote'
 import {quoteFile} from './quote-pdf'
 import type {V} from './model'
 import {drawing} from './site-plan'
 import type {StudyDoc} from '../../sdk/studies'
 let {doc,studio,history,freeze,busy}:{doc:StudyDoc;studio:Studio;history:Revision[];busy:boolean;freeze:(value:ReturnType<typeof quote>)=>void}=$props()
 const v=$derived(doc.values as V)
 function review(){
  if(v.task==='Site drawing'){
   const s=drawing(doc)
   return quote(s.v,s)
  }
  if(v.task==='By length')return quote(v)
 }
 const current=$derived(review())
 let from=$state(-1),to=$state(0)
 const left=$derived(history[from<0?history.length-1:from])
 const right=$derived(to?history[to-1]:undefined)
 const target=$derived(right??(current?.customer?{...current,customer:current.customer,margin:v.marginPct}:undefined))
 const diff=$derived(left&&target?compare(left,target):undefined)
 function pdf(r:Revision){
  requestSave(studio,()=>{
   if(studio.signal.aborted)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(quoteFile(r.customer,r));a.download='Quote-R'+r.number+'.pdf'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  })
 }
 const delta=(value:number)=>(value>0?'+':'')+money(value)
</script>
{#if current?.customer}
 <div><b>Draft · {money(current.customer.total)}</b>
  <button disabled={busy} onclick={()=>{freeze(current!);from=-1;to=0}}>Issue R{history.length+1}</button>
 </div>
 <p>Issue freezes the customer quote and private costs in this job. It sends nothing to the customer.</p>
{:else}
 <p>{current?.missing[0]??'Choose By length or Site drawing to issue a quote.'}</p>
{/if}
{#if history.length}
 <div>
  <label>Compare from
   <select value={from<0?history.length-1:from} onchange={e=>from=e.currentTarget.selectedIndex}>
    {#each history as r,i}<option value={i}>R{r.number} · {money(r.customer.total)}</option>{/each}
   </select>
  </label>
  <label>Compare to
   <select value={to} onchange={e=>to=e.currentTarget.selectedIndex}>
    <option value={0}>Draft</option>
    {#each history as r}<option value={r.number}>R{r.number} · {money(r.customer.total)}</option>{/each}
   </select>
  </label>
 </div>
 <div><span>R{left.number} · {new Date(left.issued).toLocaleDateString()}</span>
  <button onclick={()=>pdf(left)}>Download R{left.number} PDF</button></div>
 {#if diff&&target}
  <b>Price change {delta(diff.total)}</b>
  <p>Before tax {delta(diff.beforeTax)} · Tax {delta(diff.tax)} ({left.customer.taxPct}% → {target.customer.taxPct}%)</p>
  <details>
   <summary>Private comparison</summary>
   <p>Cost {delta(diff.cost)} · Margin {left.margin}% → {target.margin}%</p>
   {#each diff.changes as row}
    <b>{row.name} · {delta(row.delta)}</b>
    <p>{quantity(row.from)} → {quantity(row.to)} {row.unit} · Effective rate {money(row.before)} → {money(row.after)} per {row.unit}</p>
   {:else}<p>No quantity or cost changes.</p>{/each}
  </details>
 {/if}
{/if}
<style>
 div{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
 label{flex:1 1 126px;min-width:0}select{width:100%;display:block;font-size:16px}
 button,select,summary{box-sizing:border-box;min-height:44px;padding:8px;border:1px solid #becaca;border-radius:8px;background:white;color:#192729;cursor:pointer}
 button{font:600 14px system-ui}summary{font-weight:600;padding:11px}
 p{margin:4px 0;color:#48585b}
</style>
