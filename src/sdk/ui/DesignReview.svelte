<script lang="ts">
 import type {Snippet} from 'svelte'
 import {currency,type Snapshot} from '../design-link'
 let {snapshot,title,description,children}:{snapshot:Snapshot;title:string;description:string;children:Snippet}=$props()
 const q=$derived(snapshot.quote)
 const editor=$derived('/?app=kerfmesh.'+snapshot.app)
</script>
<header>
 <a href="/" class="brand"><img alt="" width="38" height="38" src="/k3d.webp?v=k3d3"/>Designed with KerfMesh</a>
 <a class="start" href={editor}>Start a design</a>
</header>
<div class="page">
 <section>
  <div class="kicker">{snapshot.app==='duct'?'Duct Planner':'Interior Designer'} · View only</div>
  <h1>{title}</h1>
  <p>{description}</p>
  {@render children()}
 </section>
 {#if q}
  <article>
   <div class="kicker">Quotation · INR</div>
   <h2>{q.business}</h2>
   <p>{q.scope}</p>
   <strong class="amount">{currency(q.total)}</strong>
   <table>
    <thead><tr><th>Scope</th><th>Quantity</th></tr></thead>
    <tbody>{#each q.items as item}<tr><td>{item.name}</td><td>{item.quantity}</td></tr>{/each}</tbody>
    <tfoot>
     <tr><td>Before tax</td><td>{currency(q.beforeTax)}</td></tr>
     <tr><td>Tax · {q.taxPct}%</td><td>{currency(q.tax)}</td></tr>
     <tr><th>Total</th><th>{currency(q.total)}</th></tr>
    </tfoot>
   </table>
   {#each q.notes as note}<p class="note">{note}</p>{/each}
   <p class="note">Sender-provided estimate. Confirm the scope and amount with the sender before ordering.</p>
   <button onclick={()=>window.print()}>Print quotation</button>
  </article>
 {/if}
</div>
<style>
 :global(body){margin:0;color:#172627;background:#f6f8f8;font:1rem/1.5 system-ui,sans-serif}
 :global(#review){max-width:1240px;margin:auto;padding:clamp(12px,3vw,40px);overflow-wrap:anywhere}
 header,.brand{display:flex;align-items:center;gap:10px}
 header{justify-content:space-between;border-bottom:1px solid #ccd5d4;padding-bottom:18px;margin-bottom:26px}
 a{text-decoration:none;color:inherit;font-size:.9rem;font-weight:650}
 .start,button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;border:0;border-radius:8px;background:#172929;color:white;padding:0 14px;cursor:pointer;font:600 .9rem system-ui;text-align:center}
 .page{display:grid;grid-template-columns:minmax(0,1fr) minmax(320px,34%);gap:clamp(18px,3vw,44px);align-items:start}
 section:only-child{grid-column:1/-1;max-width:900px;width:100%;margin:auto}
 h1,h2{line-height:1.15;margin:.4rem 0;letter-spacing:-.03em}
 h1{font-size:clamp(1.6rem,3vw,2.4rem)}h2{font-size:1.3rem}
 p{margin:6px 0 16px;color:#495c60}
 .kicker{font-size:.78rem;letter-spacing:.1em;font-weight:650;text-transform:uppercase;color:#276253}
 article{background:white;border:1px solid #d6dfde;border-radius:16px;padding:clamp(16px,2vw,28px)}
 .amount{font-size:1.7rem;letter-spacing:-.03em}
 table{border-collapse:collapse;width:100%;margin:18px 0;text-align:left;font-size:.9rem;font-variant-numeric:tabular-nums}
 td,th{border-bottom:1px solid #dde5e4;padding:8px 0}
 tr>:last-child{text-align:right;padding-left:8px}
 tfoot tr:last-child{font-size:1.06rem}
 .note{font-size:.875rem;margin:8px 0}button{margin-top:10px;width:100%}
 @media(max-width:800px){.page{grid-template-columns:minmax(0,1fr)}header{margin-bottom:18px}.brand{line-height:1.3}}
 @media print{header{padding:0;margin:0}.start,button,section{display:none}.page{display:block}article{padding:10px 0;border:none}tr{break-inside:avoid}}
</style>
