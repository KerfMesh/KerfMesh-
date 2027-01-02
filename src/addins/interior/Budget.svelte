<script lang="ts">
 import ShareDesign from '../../sdk/ui/ShareDesign.svelte'
 import {requestSave,type Studio} from '../../sdk/studio'
 import type {Snippet} from 'svelte'
 import {product} from './stock'
 import {quote,takeoff,type Item,type Design} from './design'
 import {money,precision,download} from './format'
 import {rateFile,shortlist,type Review} from './pricing'
 import {csv,inventory,finishOptions} from './quote'
 let {host,doc,part,editor,revision,applyRates,choose,rates=$bindable(),draft,signal}:{
  host:Studio;doc:Design;part?:Item;editor:Snippet<[string]>;revision:number
  choose:(id:string,value:string)=>void
  applyRates:(review:Review,snapshot:Design,revision:number)=>void
  rates:boolean;draft:boolean;signal:AbortSignal
 }=$props()
 const total=$derived(quote(doc))
 const usage=$derived(takeoff(doc))
 const existingCount=$derived(doc.parts.filter(p=>p.existing).length)
 let schemes=$state(false)
 let picker=$state<HTMLInputElement>(),review=$state.raw<Review>(),error=$state('')
 let cards=$state.raw<ReturnType<typeof shortlist>>([])
 let request=0
 async function load(){
   const files=Array.from(picker?.files??[])
   if(!files.length||!picker)return
   picker.value='';error='';review=undefined;cards=[]
   const current=++request
   try{
     if(files.length>5||files.some(f=>f.size>64000))throw Error('Select up to five rate cards of 64 KB each.')
     const texts=await Promise.all(files.map(f=>f.text()))
     if(current===request&&!signal.aborted){
      cards=shortlist(doc,texts)
      if(cards.length===1)review=cards[0]
     }
   }catch(e){if(current===request)error=e instanceof SyntaxError?'Choose a valid KerfMesh rate card.':(e as Error).message}
 }
 function apply(){
   try{if(review)applyRates(review,doc,revision)}
   catch(e){error=(e as Error).message}
 }
 function exportReport(kind:'estimate'|'inventory'){
   requestSave(host,()=>download('Room-'+kind+'.csv',kind==='estimate'?csv(doc):inventory(doc)))
 }
 const comparison=$derived(part&&part.kind!=='Object'?finishOptions(doc,part):undefined)
</script>
{#snippet provenance(q:Design['pricing']['quote'])}
 {#if q}
  <p>Quotation {q.number} · revision {q.revision} · valid through {q.until} · {q.until<new Date().toISOString().slice(0,10)?'Expired':'Verify with supplier'}</p>
 {:else}<p>No quotation reference supplied.</p>{/if}
{/snippet}
     {#await import("./ProjectCost.svelte") then cost}
       <cost.default {doc} {signal} disabled={draft}/>
     {:catch}<p role="alert">Project comparison unavailable.</p>{/await}
     <div class="eyebrow">ROOM ESTIMATE · INR</div>
     <h2>{money(total.total)}</h2>
     <p>{total.variance===null?'Missing prices':money(Math.abs(total.variance))+(total.variance<0?' over budget':' remaining')}</p>
          {#if total.missing.length}<p role="alert">Missing rates for {total.missing.join(', ')}. Totals are incomplete.</p>{/if}
     {#key doc}
      <ShareDesign disabled={draft} build={async()=> (await import('./share')).roomSnapshot(doc)}/>
     {/key}
     <div class="eyebrow">Budget settings</div>
     {@render editor('Budget')}
     <button class="wide" aria-expanded={rates} onclick={()=>rates=!rates}>Edit rates {rates?'−':'+'}</button>
     {#if rates}{@render editor('Rates')}{/if}
     <p>Discount applies to materials and services. Contingency follows discount. Tax applies last. Excludes staging decor, lighting and curtains.</p>
     <details class="schemes" bind:open={schemes}>
      <summary>Room finish schemes</summary>
      {#if schemes}
       {#await import('./FinishSchemes.svelte') then view}
        <view.default {doc} {choose} {draft}/>
       {:catch}<p role="alert">Finish comparison unavailable.</p>{/await}
      {/if}
     </details>
     {#if comparison&&part}
      <section class="finishes" aria-label="Compare finishes">
       <b>{part.kind} · {comparison.count===1?'Selected piece':comparison.count+' linked pieces'}</b>
       <p>{comparison.billable} to buy · {money(comparison.materials)} in materials</p>
       {#each comparison.options as option}
        <button class="wide" disabled={draft||option.finish===part.finish||option.total===null}
          aria-pressed={option.finish===part.finish} onclick={()=>choose(part!.id+'.finish',option.finish)}>
         <span>{option.finish}</span>
         <span>{money(option.total)}
          <small>{option.finish===part.finish?'Current room total':option.delta===null?'Missing prices':option.delta===0?'Same cost':(option.delta<0?'Save ':'Add ')+money(Math.abs(option.delta))}</small>
         </span>
        </button>
       {/each}
       <small>Choose a finish to review the change before applying it.</small>
      </section>
     {/if}
     <p class="origin">{doc.pricing.supplier} · {doc.pricing.source} · {doc.date}{doc.pricing.adjusted?' · locally edited':''}</p>
     {@render provenance(doc.pricing.quote)}
     <div class="rateActions">
      <input hidden type="file" multiple accept=".kmr,.json" bind:this={picker} onchange={load}/>
      <button disabled={draft} onclick={()=>picker?.click()}>Import rates</button>
      <button disabled={draft} onclick={()=>requestSave(host,()=>download('Room-rates.kmr',rateFile(doc)))}>Save rates</button>
     </div>
     <small>Compare up to five rate cards at once. Verify each supplier and date.</small>
     {#if cards.length>1}
      {#each cards as row}
       <button class="wide supplier" aria-pressed={review===row} disabled={draft} onclick={()=>review=row}>
        <span>{row.pricing.supplier} · {row.date}<small>{row.pricing.source}</small></span>
        <span>{money(row.total)}<small>{row.difference===null?'Missing prices':row.difference===0?'Same total':(row.difference<0?'Save ':'Add ')+money(Math.abs(row.difference))}</small></span>
       </button>
      {/each}
     {/if}
     {#if review}
      <section aria-label="Compare rate card">
       <b>{review.pricing.supplier} · {review.date}</b>
       {@render provenance(review.pricing.quote)}
       <p>{review.pricing.source}{review.pricing.adjusted?' · locally edited':''}</p>
       <p>{review.changed.length} price changes · New total {money(review.total)}</p>
       {#each review.changed as row}
        <div class="costrow">{row.sku} / {row.unit}<small>{money(row.before)} → {money(row.paise)}</small></div>
       {/each}
       <div class="rateActions"><button onclick={()=>review=undefined}>Cancel</button>
        <button disabled={draft} class="primaryKM" onclick={apply}>Apply rates</button></div>
      </section>
     {/if}
     {#if error}<p role="alert">{error}</p>{/if}
     {#if doc.parts.some(p=>!p.existing&&product(p.kind))}
      <p>Furniture estimates cover panels, finishes, foam and listed hardware. Allow separately for appliances, plumbing, mirrors and accessories.</p>
     {/if}
     <button class="wide primaryKM" disabled={!!draft} onclick={()=>exportReport('estimate')}>Export itemized CSV</button>
     <button class="wide" disabled={!!draft} onclick={()=>exportReport('inventory')}>Export furniture CSV</button>
     {#if existingCount}<p>{existingCount} existing items remain in the room and physics study. Their purchase cost is excluded.</p>{/if}
     <button class="wide" disabled={!!draft} onclick={()=>window.print()}>Print estimate</button>
     <div class="eyebrow">PURCHASE QUANTITIES</div>
     <p>Panel grade unspecified · 18 mm ply · {doc.waste}% waste · {doc.sheet?'2.44 × 1.22 m sheets':'Purchased by area'}</p>
     {#each total.rows as row}
      <div class="costrow"><div>{row.sku}<small>{precision(row.net)} → {row.bill===null?'Unpriced':precision(row.bill)} {row.unit} · {money(row.price)}/{row.unit}</small></div><b>{money(row.cost)}</b></div>
     {/each}
     <div class="costrow">Materials <b>{money(total.subtotal)}</b></div>
     <div class="costrow">Labor <b>{money(Math.round(doc.labor*100))}</b></div>
     <div class="costrow">Delivery <b>{money(Math.round(doc.delivery*100))}</b></div>
     <div class="costrow">Installation <b>{money(Math.round(doc.installation*100))}</b></div>
     <div class="costrow">Discount · {doc.discount}% <b>−{money(total.reduction)}</b></div>
     <div class="costrow">Contingency · {doc.contingency}% <b>{money(total.reserve)}</b></div>
     <div class="costrow">Before tax <b>{money(total.base)}</b></div>
     <div class="costrow">Tax · {doc.tax}% <b>{money(total.tax)}</b></div>
     <div class="costrow">Total <b>{money(total.total)}</b></div>
     <div class="eyebrow">BY COMPONENT · MATERIALS</div>
     {#each [...total.allocation] as [id,cost]}
      <details><summary class="costrow">{id==='Room'?'Room':doc.parts.find(p=>p.id===id)?.kind+' '+(doc.parts.findIndex(p=>p.id===id)+1)}<b>{money(cost)}</b></summary>
       {#each usage.filter(line=>line.part===id) as line}
        <div class="costrow">{line.sku}<small>{precision(line.quantity)} {line.unit} net</small></div>
       {/each}
      </details>
     {/each}
<style>
 .schemes{padding:10px 0;border-block:1px solid #ddd;margin:10px 0;font-size:13px}
 .schemes summary{padding:6px 0;font-weight:600;font-size:14px}
 .schemes summary::before{margin-right:8px}
 @media print{.schemes{display:none}}
 .rateActions{display:flex;gap:6px}
 .rateActions button{min-width:0;padding-inline:4px;white-space:normal;flex:1;justify-content:center;border:1px solid #ccc;min-height:40px}
 section{display:block;background:#f5f5f4;padding:12px;margin:10px 0;font-size:13px;overflow-wrap:anywhere}
 .origin{overflow-wrap:anywhere}
 summary{cursor:pointer}
 summary::before{content:'+'}
 details[open] summary::before{content:'−'}
 summary b{margin-left:auto}
 p[role=alert]{color:#a23a13}
 @media print{section,.rateActions,p[role=alert]{display:none}}

 .supplier{white-space:normal!important;justify-content:space-between!important;text-align:left;overflow-wrap:anywhere}
 .supplier small{display:block}
 .finishes{padding:12px 0;border-block:1px solid #ddd;margin:12px 0}
 .finishes .wide{white-space:normal;justify-content:space-between;text-align:right;margin:4px 0;font-size:14px}
 .finishes .wide[aria-pressed=true]{opacity:1}
 .finishes small{display:block;white-space:normal}
</style>
