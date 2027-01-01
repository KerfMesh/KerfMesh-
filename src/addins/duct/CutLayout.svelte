<script lang="ts">
 import type {CutPlan} from './cutting'
 import {sheetPreview} from './cutting-svg'
 let {plan}:{plan:CutPlan}=$props()
 let page=$state(0)
 const index=$derived(Math.min(page,plan.sheets.length-1))
 const sheet=$derived(plan.sheets[index])
 const preview=$derived(sheetPreview(plan,sheet))
 const before=$derived(plan.baseline),after=$derived(plan.optimized)
 const saved=$derived(before.count-after.count)
 const area=(mm:number)=>mm>0&&mm<500?'<0.001':String(+(mm/1e6).toFixed(3))
 const money=(paise?:number)=>paise===undefined?'Unpriced':'₹'+(paise/100).toLocaleString('en-IN',{maximumFractionDigits:2})
 const percent=$derived(+(100*plan.netMm2/after.grossMm2).toFixed(1))
</script>
<div class="layout">
 <div class="score" role="status">
  <b>{after.count} {after.count===1?'sheet':'sheets'} · {percent}% yield</b>
  <span>{saved?saved+' fewer '+(saved===1?'sheet':'sheets'):'Same sheet count'}</span>
 </div>
 <table aria-label="Stock comparison">
  <thead><tr><th>Stock</th><th>First fit</th><th>Optimized</th></tr></thead>
  <tbody>
   <tr><th>Sheets</th><td>{before.count}</td><td>{after.count}</td></tr>
   <tr><th>Unused m²</th><td>{area(before.wasteMm2)}</td><td>{area(after.wasteMm2)}</td></tr>
   <tr><th>Cost</th><td>{money(before.costPaise)}</td><td>{money(after.costPaise)}</td></tr>
  </tbody>
 </table>
 {#if after.costPaise===undefined}<p>Enter every material rate to compare full sheet costs.</p>{/if}
 <div class="nav">
  {#if after.count>1}<button aria-label="Previous sheet" disabled={!index} onclick={()=>page=index-1}>←</button>{/if}
  <b>Sheet {sheet.number} of {after.count}</b>
  {#if after.count>1}<button aria-label="Next sheet" disabled={sheet.number===after.count} onclick={()=>page=index+1}>→</button>{/if}
 </div>
 <div class="meta">{sheet.material} · {sheet.gauge} mm · {plan.stock.widthMm} × {plan.stock.heightMm} mm</div>
 <img src={preview} alt={'Cut layout · sheet '+sheet.number} />
 <p>Dashed lines show seams and folds. ↻ marks a 90° turn.</p>
 <details>
  <summary>Placed blanks · {sheet.cuts.length}</summary>
  {#each sheet.cuts as c}
   <div class="part"><b>{c.id} · {c.part.label}</b><span>{+c.widthMm.toFixed(2)} × {+c.heightMm.toFixed(2)} mm{c.turned?' ↻':''}</span></div>
  {/each}
 </details>
 <details>
  <summary>Stock and waste</summary>
  <p>Net {area(plan.netMm2)} m² from {area(after.grossMm2)} m² of full sheets. Unused stock includes trim ({area(plan.trimMm2)} m²), openings and profile offcuts ({area(plan.shapeLossMm2)} m²), kerf and remnants.</p>
  {#if plan.kerfMm2!==undefined&&plan.remnantMm2!==undefined}
   <p>Rectangular remnants {area(plan.remnantMm2)} m² · straight-cut kerf {area(plan.kerfMm2)} m².</p>
  {/if}
  <p>Compare largest-first placement with a bounded search using each blank’s outer rectangle. Grouped by material, gauge and rate. Costs use full sheets, independent of quote allowances.</p>
  {#if plan.batched}<p>Large groups use batches of 64. The whole first-fit layout is kept if it uses fewer sheets.</p>{/if}
 </details>
</div>
<style>
 .layout{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;gap:8px;color:#172426;font:14px/1.45 system-ui;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
 .score,.nav,.part{display:flex;gap:5px 10px;align-items:center;flex-wrap:wrap;justify-content:space-between}
 .score{border-radius:8px;background:#edf5f3;color:#16483f;padding:10px}
 table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}
 th,td{font-weight:400;border-bottom:1px solid #d9e1e2;padding:7px 2px;text-align:right}
 th:first-child{text-align:left}
 thead th,td:last-child{font-weight:600}
 .nav{justify-content:center}
 button{box-sizing:border-box;width:44px;min-height:44px;background:white;border:1px solid #b8c8c9;color:#172426;cursor:pointer;border-radius:8px;font:20px system-ui}
 button:disabled{opacity:.45;cursor:default}
 .meta,p,.part{font-size:13px;line-height:1.5;color:#425559;margin:0}
 .meta{text-align:center}
 img{display:block;width:100%;max-height:330px;object-fit:contain}
 details{border-bottom:1px solid #d9e1e2}
 summary{box-sizing:border-box;cursor:pointer;padding:10px 0;font-weight:600;min-height:44px}
 details p,.part{margin-bottom:8px}
</style>
