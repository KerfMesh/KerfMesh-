<script lang="ts">
 import {canopy,type Hood} from './hood'
 import Draft from './Draft.svelte'
 let {v}:{v:Hood}=$props()
 let flat=$state(false)
 const r=$derived(canopy(v)),hole=$derived(r.cut)
 const mm=(n:number)=>+n.toFixed(2)
 const opening=$derived(hole?(hole.type==='Round'?'Ø'+mm(hole.w):mm(hole.w)+' × '+mm(hole.d))+
  ' mm opening · '+mm(hole.x)+' mm from left and '+mm(hole.y)+' mm from back of top to cut edges':'Solid top')
 const rupees=(n:number)=>(n/100).toLocaleString('en-IN',{style:'currency',currency:'INR'})
</script>
<section>
 <div class="head">
  <b>{v.hoodStyle} canopy · {r.l} × {r.d} × {r.h} mm</b>
  <button aria-pressed={!flat} onclick={()=>flat=false}>2D sketch</button>
  <button aria-pressed={flat} onclick={()=>flat=true}>Flat panels</button>
 </div>
 <p>Enter the rim length and vertical height. Check the template depth, top and outlet under Shape and Outlet. These dimensions are assumptions until verified.</p>
 <div class="grid">
  {#if flat}
   {#each r.panels as p}
    <Draft title={p.name+' · '+p.net.toFixed(3)+' m² · '+rupees(p.paise)}
     base={p.base} top={p.top} height={p.height} left={p.left} cut={p.name==='Top'?hole:undefined}
     detail={p.name==='Top'?opening:'Edges L / R '+mm(p.edgeA)+' / '+mm(p.edgeB)+' mm · upper insets '+mm(p.left)+' / '+mm(p.right)+' mm'}/>
   {/each}
  {:else}
   <Draft title="Front elevation" base={r.l} top={r.top} height={r.h} left={r.side}
    detail={'Each end steps in '+mm(r.side)+' mm. Front slope length '+mm(r.panels[0].height)+' mm.'}/>
   <Draft title="Left elevation · back at left" base={r.d} top={r.depth} height={r.h} left={r.back}
    detail={'Setbacks · back '+mm(r.back)+' mm · front '+mm(r.front)+' mm. Side slope length '+mm(r.panels[2].height)+' mm.'}/>
   <Draft title="Plan · front below" base={r.l} height={r.d} plan={r} cut={hole}
    detail={'Top '+mm(r.top)+' × '+mm(r.depth)+' mm · '+opening}/>
  {/if}
  <div class="faceCard">
   <b>Sheet estimate</b>
   <p>{v.hoodMaterial} · {v.hoodGauge} mm · {v.hoodDensity} kg/m³</p>
   <div>Five faces <strong>{r.gross.toFixed(4)} m²</strong></div>
   <div>Opening <strong>−{(hole?.area??0).toFixed(4)} m²</strong></div>
   <div>Net skin <strong>{r.net.toFixed(4)} m²</strong></div>
   <div>Gross + {v.hoodWaste}% <strong>{r.bill.toFixed(4)} m²</strong></div>
   <div>{rupees(r.price)}/m² <strong>{rupees(r.total)}</strong></div>
   <p>Stock weight {r.purchaseKg.toFixed(2)} kg. The cutout reduces fitted weight. Sheet cost includes its offcut.</p>
  </div>
 </div>
 <p>Nominal flat sizes for estimating. The underside is open. Seams, tabs, bend allowances, nesting losses, supports and labour are excluded. Verify before cutting.</p>
</section>
<style>
 section{display:block;background:white;border-radius:12px;padding:16px}
 .head,.faceCard div{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
 b{font:600 17px/1.4 system-ui;margin-right:auto}button{background:white;color:inherit;border:1px solid #bbc5c5;border-radius:7px;padding:10px;cursor:pointer;font:inherit}
 button[aria-pressed=true]{background:#1c2024;color:white}p{font:13px/1.55 system-ui;color:#49585b;margin:10px 0}
 .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,325px),1fr));gap:12px}
 .faceCard{padding:16px;border:1px solid #dbe6e4;border-radius:10px;overflow-wrap:anywhere}
 .faceCard div{justify-content:space-between;border-top:1px solid #e2e8e6;padding:9px 0;font-variant-numeric:tabular-nums}
</style>
