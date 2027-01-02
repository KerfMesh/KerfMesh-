<script lang="ts">
 import type {run,straight} from './model'
 import {tableCSV} from '../../sdk/studies'
 let {result:r}:{result:ReturnType<typeof run|typeof straight>}=$props()
 const p=$derived(r.profile),v=$derived(r.v)
 const scale=$derived(108/Math.max(p.width,p.height))
 const w=$derived(p.width*scale),h=$derived(p.height*scale)
 const rupees=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
 function money(value:number|null){return value===null?'—':rupees.format(value/100)}
 function exportCost(){
  if(!r.cost)return
  const csv=tableCSV([['Profile','Size','Material','Item','Net','Billable','Unit','INR per unit','Amount INR'],
   ...r.cost.rows.map(row=>[v.profile,p.label,v.material,row.sku,row.net,row.bill!,row.unit,row.price!/100,row.cost!/100]),
   ['','','','Total','','','','',r.cost.total!/100]])
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
  a.download='Duct-estimate.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
</script>
<section aria-label="Duct quantities and cost">
 <div class="head">
  <svg viewBox="0 0 160 146" role="img" aria-label={v.profile+' cross-section '+p.label}>
   <rect width="160" height="146" fill="#f2f6f5" rx="10"/>
   <g fill="white" stroke="#244c50" stroke-width="5">
    {#if p.round}<circle cx="80" cy="73" r={w/2}/>
    {:else}<rect x={80-w/2} y={73-h/2} width={w} height={h}/>{/if}
   </g>
   <path d="M10 73H150M80 5V141" stroke="#729193" stroke-dasharray="5 4" />
  </svg>
  <div>
   <small>{v.material} · {p.pipe?'Purchased by length':v.gauge+' mm sheet'}</small>
   <h3>{v.profile} · {p.label}</h3>
   <p>{r.route.lengthM.toFixed(3)} m run · {r.massKg.toFixed(2)} kg before waste</p>
   {#if p.pipe}
    <p>{v.pipeMass} kg/m · {money(Math.round(v.pipeRate*100))}/m</p>
   {:else}
    <p>{p.blankMm.toFixed(1)} mm blank including {v.seam} mm seam · {r.sheetM2.toFixed(3)} m² net</p>
    <p>{v.density} kg/m³ {v.rateBasis==='Per kg'?'· '+money(Math.round(v.metal*100))+'/kg':''}</p>
   {/if}
  </div>
 </div>
 {#if r.cost}
  <div class="lines">
   {#each r.cost.rows as row}
    <div>
     <span>{row.sku}{row.sku==='Sheet'||row.sku==='Pipe'?' · '+v.waste+'% extra':''}</span>
     <small>{+row.bill!.toFixed(6)} {row.unit} × {money(row.price)}</small>
     <b>{money(row.cost)}</b>
    </div>
   {/each}
   <div class="total"><span>Estimated total</span><small>{money(r.cost.total!/r.route.lengthM)} per metre</small><b>{money(r.cost.total)}</b></div>
  </div>
  <button onclick={exportCost}>Export estimate CSV</button>
 {:else}
  <p>Resolve blocked sections or supports to price this run.</p>
 {/if}
 <p class="note">Set dimensions in Section and prices in Rates. Material names are labels. Verify density or pipe mass and supplier rates. Quantities use centreline lengths. Installation defaults to ₹0/m. Tax excluded.</p>
</section>
<style>
 section{display:block;container-type:inline-size;min-width:0;padding:16px;background:white;border-radius:12px;color:#1c2024}
 .head{display:flex;gap:16px;align-items:center;overflow-wrap:anywhere}
 svg{width:clamp(78px,22%,130px);height:auto;flex:none}
 h3{font:600 19px/1.3 system-ui;margin:5px 0}
 p,small{font:13px/1.5 system-ui;color:#49585b;margin:2px 0}
 .lines{margin:14px 0;font-variant-numeric:tabular-nums}
 .lines div{display:grid;grid-template-columns:1fr 1.35fr auto;gap:5px 12px;align-items:center;padding:10px 2px;border-top:1px solid #dee5e5}
 b{text-align:right}.total{font-weight:600;color:#214e4d}
 button{background:white;color:inherit;font:inherit;cursor:pointer;border:1px solid #bbc5c5;border-radius:7px;padding:10px}
 button:hover{background:#eef4f3}.note{margin-top:10px}
 @container(max-width:540px){
  .head{display:grid;grid-template-columns:64px minmax(0,1fr);gap:3px 12px}
  .head div{display:contents}
  svg{width:100%;grid-row:1 / 3}
  h3{font-size:16px;margin:0}
  .head p{grid-column:1/-1;margin:0}
  .lines div{grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;overflow-wrap:anywhere}
  .lines small{grid-row:2;grid-column:1/-1}
  .lines b{max-width:14ch}
  button{width:100%;min-height:44px}
 }
</style>
