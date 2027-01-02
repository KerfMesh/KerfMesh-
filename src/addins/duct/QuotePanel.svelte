<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {requestSave,type Changes,type Studio} from '../../sdk/studio'
 import type {Site} from './site-plan'
 import {spec,type V} from './model'
 import {quote,quantity,money} from './quote'
 import {quoteFile} from './quote-pdf'
 let {v,site,studio,set}:{v:V;site?:Site;studio:Studio;set:(changes:Changes)=>void}=$props()
 const fields=spec.sections.flatMap(s=>s.fields)
 const result=$derived(quote(v,site))
 const rate=$derived(v.profile==='Round pipe'?'pipeRate':v.rateBasis==='Per kg'?'metal':'areaRate')
 let notice=$state(''),busy=$state(false)
 function edit(id:keyof V,input:HTMLInputElement){
  if(input.reportValidity())set({[id]:input.type==='text'?input.value.trim():input.valueAsNumber})
  queueMicrotask(()=>input.value=String(v[id]))
 }
 function output(share:boolean){
  const current=result.customer
  if(!current||busy)return
  notice=''
  requestSave(studio,()=>{
   if(studio.signal.aborted||current!==result.customer)return
   try{
    const file=quoteFile(current)
    if(share&&navigator.canShare?.({files:[file]})){
     busy=true
     void navigator.share({files:[file],title:'Duct quotation'}).catch(e=>{
      if(e.name!=='AbortError')notice='Sharing unavailable. Download the PDF and attach it in WhatsApp.'
     }).finally(()=>busy=false)
    }else{
     const a=document.createElement('a')
     a.href=URL.createObjectURL(file);a.download=file.name;a.click()
     setTimeout(()=>URL.revokeObjectURL(a.href),5000)
     if(share)notice='Attach the downloaded PDF in WhatsApp or another messaging app.'
    }
   }catch{busy=false;notice='Unable to prepare the file. Try Download PDF again.'}
  })
 }
</script>
{#snippet field(id:keyof V,label:string)}
 {const f=$derived(fields.find(f=>f.id===id)!)}
 <div class="numeric">{label}
  {#if f.type==='text'}
   <input aria-label={label} type="text" required maxlength="160" value={v[id]} onchange={e=>edit(id,e.currentTarget)}/>
  {:else}
   <Quantity name={label} unit={f.unit} value={v[id]} commit={node=>edit(id,node)}>
    <input aria-label={label} type="text" role="spinbutton" required inputmode="decimal" min={f.min} max={f.max} step="any"/>
   </Quantity>
  {/if}
 </div>
{/snippet}
<div class="quote" role="region" aria-label="Quote review">
 <p>{site?'Committed drawing only. Preview changes are excluded.':'Straight section only. Use the shape and size above.'} Check sample rates before sharing.</p>
 {#if !site}
  <div class="pair">{@render field('straightLength','Length')}{@render field(rate,'Supplier rate')}</div>
 {/if}
 <div class="pair">{@render field('marginPct','Gross margin')}{@render field('taxPct','Sales tax')}</div>
 <details>
  <summary>Private costs · {money(result.cost)}</summary>
  {#each result.items as i}
   <div class="line"><span>{i.name} · {quantity(i.quantity)} {i.unit}</span><b>{i.cost?money(i.cost):'Unpriced'}</b></div>
  {/each}
  {#if site?.network}
   <div class="pair">
    {#if site.branches.some(b=>b.kind==='T')}{@render field('teeRate','T junction')}{/if}
    {#if site.branches.some(b=>b.kind==='Y')}{@render field('wyeRate','Y junction')}{/if}
    {#if site.parts.some(l=>l.taperM)}{@render field('reducerRate','Transition')}{/if}
   </div>
   <p>Enter each junction as an add-on and each transition including material. Verify rates across sizes.</p>
  {/if}
  <div class="pair">{@render field('fabrication','Extra labour')}{@render field('freight','Delivery cost')}</div>
  <p>Labour, delivery and tax are shared with Estimate. Its discount and contingency stay separate. Verify installation is charged only once.</p>
 </details>
 {#if result.missing.length}
  <div role="status">{#each result.missing as issue}<p>{issue}</p>{/each}
   <p>Review Private costs, Rates and any blower or hood prices. An incomplete quote cannot be exported.</p>
  </div>
 {:else if result.customer}
  {const q=$derived(result.customer!)}
  {@render field('quoteBusiness','Business name')}
  <div class="paper">
   <small>CUSTOMER QUOTE</small>
   <strong>{q.business}</strong>
   <p>{q.scope}</p>
   {#each q.items as item}<div class="line"><span>{item.name}</span><span>{item.quantity}</span></div>{/each}
   <div class="line"><span>Before tax</span><b>{money(q.beforeTax)}</b></div>
   <div class="line"><span>Tax · {q.taxPct}%</span><b>{money(q.tax)}</b></div>
   <div class="line total"><b>Total</b><b>{money(q.total)}</b></div>
   <p>{q.notes.join(' ')}</p>
  </div>
  <div class="pair"><button disabled={busy} onclick={()=>output(false)}>Download PDF</button>
   <button disabled={busy} onclick={()=>output(true)}>Share PDF</button></div>
  <p>Choose WhatsApp in your share menu or attach the PDF. Only the customer quote is included. Keep the project and reports private.</p>
 {/if}
 {#if notice}<p role="status">{notice}</p>{/if}
</div>
<style>
 .quote{display:grid;gap:12px;min-width:0;overflow-wrap:anywhere;font:14px/1.45 system-ui;color:#192326}
 .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .numeric{display:grid;gap:4px;font-weight:550;min-width:0;align-content:end}
 input,button{font:inherit;min-width:0;min-height:44px;border:1px solid #bbc9c9;border-radius:8px;padding:8px;color:inherit;background:white;width:100%;box-sizing:border-box}
 input{font-size:16px;height:44px}button,summary{cursor:pointer;font-weight:600}
 button:last-child{background:#173d38;color:white;border-color:#173d38}
 p{margin:0;color:#465859}summary{padding:12px 0}details{border-block:1px solid #d6dfdf}
 details .pair{margin:10px 0}details p{padding-bottom:10px}
 .paper{border:1px solid #ccd9d7;border-radius:12px;padding:14px;background:#f6f9f8}
 small{letter-spacing:.09em;color:#346459;font-weight:650}
 strong{display:block;font-size:18px;margin:6px 0}
 .line{display:flex;justify-content:space-between;gap:10px;padding:6px 0;font-variant-numeric:tabular-nums}
 .line>*:last-child{text-align:right}
 .total{border-top:1px solid #bbc9c9;font-size:18px;margin:6px 0}
 [role=status] p{color:#803513}
</style>
