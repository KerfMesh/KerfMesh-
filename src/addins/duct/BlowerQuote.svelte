<script lang="ts">
 import type {Changes} from '../../sdk/studio'
 import {catalogue,priceKey,options,type Selection} from './selection'
 import {spec} from './model'
 let {values,q,change}:{values:Changes;q?:Selection;change:(c:Changes)=>void}=$props()
 const price=$derived(priceKey(String(values.fanChoice)))
 const pricingOnly=$derived(q!==undefined&&q.pa===undefined)
 const fields=spec.sections.flatMap(s=>s.fields)
 const money=(amount?:number)=>amount===undefined?'Unpriced':'₹'+amount.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
</script>
{#snippet input(id:string,title:string)}
 {const f=$derived(fields.find(f=>f.id===id)!)}
 <label>{title} ({f.unit})
  <input type="number" inputmode="decimal" step="any" min={f.min} max={f.max} aria-label={title}
   placeholder={f.unit==='₹'?'Unpriced':'0'} value={values[id]||''}
   oninput={e=>change({[id]:e.currentTarget.value===''&&f.min===0?0:e.currentTarget.valueAsNumber})}/>
 </label>
{/snippet}
<details>
 <summary>Blower &amp; outdoor costs <span>{price?values.fanChoice:pricingOnly?'Select for pricing':'Compare models'}</span></summary>
 {#if pricingOnly}
  <p class="warn">Pricing only. Verify network airflow and pressure with the supplier.</p>
 {:else}
  <div class="grid">
   {@render input('flow','Required airflow')}
   {@render input('additionalPa','Other losses')}
  </div>
 {/if}
 {#if q?.pa!==undefined}
  <p>Estimated duty <strong>{values.flow} m³/h at {Math.ceil(q.pa)} Pa</strong></p>
  {#if q.suggested&&q.suggested.name!==values.fanChoice}
   <button onclick={()=>change({fanChoice:q!.suggested!.name})}>Use {q.suggested.name}</button>
  {:else if !q.suggested}
   <p>No catalogue match. Check a supplier curve.</p>
  {/if}
 {/if}
 <label>Selected blower
  <select value={values.fanChoice} onchange={e=>change({fanChoice:e.currentTarget.value})}>
   {#each options as name}
    {const capacity=$derived(q?.rows.find(r=>r.name===name))}
    <option value={name}>{pricingOnly&&name==='Compare'?'Select for pricing':name}{capacity?' · '+(capacity.available===undefined?'outside range':Math.floor(capacity.available)+' m³/h'):''}</option>
   {/each}
  </select>
 </label>
 {#if !pricingOnly&&values.fanChoice==='Supplier curve'}
  <div class="grid">
   {@render input('fanPa','Shutoff pressure')}
   {@render input('free','Free airflow')}
  </div>
  <small>Two-point approximation. Replace example values with supplier data.</small>
 {:else if !pricingOnly}
  <small><a href={catalogue} target="_blank" rel="noreferrer">S&amp;P STXD reference</a> · Next published pressure step. Verify duty, mounting and grease service with the supplier.</small>
 {/if}
 {#if price}
  {#if q&&!pricingOnly}
  <p class={{warn:!q.meets}}>{q.check}</p>{/if}
  {@render input(price,'Blower price')}
 {/if}
 <div class="grid">
  {@render input('outdoorRate','Per outdoor support')}
  {@render input('standRate','One stand')}
 </div>
 <details><summary>Outdoor spacing · {values.outdoorSpacing} m</summary>
  {@render input('outdoorSpacing','Budget spacing')}
  <small>Counts each outdoor span separately, rounding up. Confirm actual fixings on site.</small>
 </details>
 {#if q}
  {#each q.items as item}
   <div class="price"><span>{item.count} × {item.name}</span><span>{money(item.amount)}</span></div>
  {/each}
  <div class="price sum">Added to estimate <strong>{money(q.extra)}</strong></div>
 {/if}
</details>
<style>
 details{min-width:0;border-top:1px solid #dce3e4;padding-top:4px}
 summary{cursor:pointer;font-weight:600;padding:10px 0;line-height:1.5}
 summary span{display:block;color:#146355;font-weight:500;font-size:13px}
 label{display:block;font-size:12px;min-width:0;margin:6px 0}
 .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;align-items:end}
 input,select,button{width:100%;box-sizing:border-box;border:1px solid #bdc9ca;color:#162125;border-radius:8px;min-height:44px;background:white;font:16px system-ui;padding:6px;margin-top:4px}
 button,button:enabled:hover,button:enabled:active{cursor:pointer;color:white;background:#164943;font-size:14px}
 p{margin:6px 0}.warn{color:#9d361d}
 a{color:#155d57}small{display:block;font:13px system-ui;letter-spacing:normal;line-height:1.45;color:#47575b}
 .price{display:flex;justify-content:space-between;gap:6px;font-size:13px;padding:5px 0}
 .sum{border-top:1px solid #dce3e4;padding-top:10px;font-weight:600}
</style>
