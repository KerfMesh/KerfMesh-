<script lang="ts">
 import type {Changes} from '../../sdk/studio'
 import type {V} from './model'
 import {example,job} from './job'
 let {v,set}:{v:V;set:(c:Changes)=>void}=$props()
 const gradient=$props.id()
 const q=$derived(job(v))
 const money=(p:number)=>(p/100).toLocaleString('en-IN',{currency:'INR',style:'currency'})
 const mm=(m:number)=>+m.toFixed(4)
</script>
<section>
 <div class="bar"><b>Exhaust estimate</b><small>Draft · INR</small></div>
 <p>Choose By length for the straight section, Pipe + sheet for a mixed run or No run for components alone. Include the canopy or rectangular fitting under Scope.</p>
 {#if q.legs.length===2}
  <div class="sketch" aria-label="Mixed exhaust parts">
   <svg viewBox="0 0 480 152" role="img" aria-label="Pipe and sheet linked by one purchased adapter">
    <defs>
     <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
      <stop stop-color="#718991"/><stop offset=".33" stop-color="#edf6f7"/><stop offset="1" stop-color="#7e969b"/>
     </linearGradient>
    </defs>
    <g stroke="#3b585f" stroke-width="1.3">
     <path d="M33 44H204V92H33Z" fill={'url(#'+gradient+')'}/><ellipse cx="33" cy="68" rx="10" ry="24" fill="#425d64"/>
     <path d="M204 44L266 31L284 17V89L266 105L204 92Q186 69 204 44Z" fill="#c4dad9"/>
     <path d="M204 44L266 31L284 17L207 43Z" fill="#edf6f7"/>
     <path d="M266 31L284 17H461L443 31Z" fill="#e8f0ef"/>
     <path d="M266 31H443V105H266Z" fill="#b7ccce"/>
     <path d="M443 31L461 17V89L443 105Z" fill="#425d64"/>
    </g>
    <g text-anchor="middle" font-size="14" font-family="system-ui" fill="#223b40">
     <text x="102" y="132">{mm(q.legs[0].net)} m pipe</text>
     <text x="232" y="132">1 adapter</text>
     <text x="370" y="132">{mm(q.legs[1].net)} m duct</text>
    </g>
   </svg>
   <small>Schematic · enter fitting takeouts for each span, or use zero for net cut lengths.</small>
  </div>
 {/if}
 {#each q.legs as l}
  <div class="part">
   <b>{l.profile} · {l.p.label}</b>
   <p>{l.span} m − {l.take} mm takeout = {mm(l.net)} m · {l.mass.toFixed(2)} kg</p>
   {#if !l.p.pipe}<p>{v.material} · {v.gauge} mm · {mm(l.p.blankMm)} mm including seam × {mm(l.net)} m = {mm(l.sheet)} m²</p>{/if}
  </div>
 {/each}
 {#each q.skins as s}
  <div class="part">
   <b>{s.name} · {s.r.panels.length} panels</b>
   <p>{v.hoodMaterial} · {v.hoodGauge} mm · {mm(s.r.gross)} m² gross · {mm(s.r.net)} m² fitted · {s.r.mass.toFixed(2)} kg</p>
  </div>
 {/each}
 <div class="lines">
  {#each q.rows as row}
   <div><span>{row.sku}</span><small>{row.price===null?'Set a positive rate':mm(row.bill!)+' '+row.unit+' × '+money(row.price)}</small><strong>{row.cost===null?'Unpriced':money(row.cost)}</strong></div>
  {/each}
  {#if q.total!==null}
   <div><span>Labour + delivery</span><small>{money(q.charges.labor)} + {money(q.charges.delivery)}</small><strong>{money(q.charges.labor+q.charges.delivery)}</strong></div>
   {#if q.reduction}<div><span>Discount</span><small>{v.discountPct}%</small><strong>−{money(q.reduction)}</strong></div>{/if}
   {#if q.reserve}<div><span>Contingency</span><small>{v.reservePct}%</small><strong>{money(q.reserve)}</strong></div>{/if}
   <div><span>Tax</span><small>{v.taxPct}%</small><strong>{money(q.tax)}</strong></div>
   <div class="total"><b>Estimated total</b><strong>{money(q.total)}</strong></div>
  {/if}
 </div>
 <p>Installation uses net straight length. Material includes the selected extra stock. Mass excludes the purchased adapter. Room routing, supports and elbows are separate. Confirm supplier dimensions and prices.</p>
 {#if v.addReducer==='Yes'}<p>The rectangular fitting is a separate item. It cannot replace the round adapter.</p>{/if}
 <details>
  <summary>Try a mixed example</summary>
  <p>This sets a 2 m pipe at ₹900/m, 3 m of 300 mm square duct without seams at ₹800/m² and one ₹450 adapter. It resets charges, extra stock, scope and shared run settings. Undo restores the previous values.</p>
  <button onclick={()=>set(example)}>Apply ₹5,130 example</button>
 </details>
</section>
<style>
 section{display:block;background:white;padding:18px;border-radius:12px;overflow-wrap:anywhere}
 .bar,.total{display:flex;align-items:center;justify-content:space-between;gap:10px}
 b{font:600 16px/1.4 system-ui}.bar b,.total strong{font-size:20px}
 small,p{font:13px/1.55 system-ui;color:#4b6064;margin:7px 0}
 .sketch{border-radius:10px;padding:12px;background:#f3f7f6;text-align:center;margin:12px 0}
 svg{max-width:610px;width:100%;display:block;margin:auto}
 .part{border-top:1px solid #e0e7e7;padding:11px 0 4px}
 .lines{font-variant-numeric:tabular-nums;margin:13px 0}
 .lines>div{border-top:1px solid #dee5e5;padding:9px 3px}
 .lines>div:not(.total){display:grid;grid-template-columns:1fr 1.4fr auto;gap:6px;align-items:center}
 .lines small{margin:0}.total{color:#1a5251}summary,button{cursor:pointer}
 details{margin-top:16px}button{background:white;border:1px solid #aababb;border-radius:7px;padding:10px;color:inherit;font:inherit}
 @media(max-width:650px){.lines>div:not(.total){grid-template-columns:1fr auto}.lines small{grid-row:2}}
</style>
