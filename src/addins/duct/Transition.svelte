<script lang="ts">
 import type {Changes} from '../../sdk/studio'
 import type {V} from './model'
 import Draft from './Draft.svelte'
 import {transition,snapshot,choose} from './transition'
 let {v,set}:{v:V;set:(changes:Changes)=>void}=$props()
 const r=$derived(transition(v)),copy=$derived(snapshot(v))
 const mm=(n:number)=>+n.toFixed(2)
 function position(n:number,negative:string,positive:string){
  return n===0?'centred':mm(Math.abs(n))+' mm '+(n<0?negative:positive)
 }
 let flat=$state(false)
</script>
<section>
 <div class="bar">
  <b>Rectangular transition</b>
  <button aria-pressed={!flat} onclick={()=>flat=false}>Elevations</button>
  <button aria-pressed={flat} onclick={()=>flat=true}>Flat panels</button>
 </div>
 <p>Enter both opening sizes and the distance between them. Align an edge or choose Free under Alignment to enter a signed offset.</p>
 <div class="grid">
  {#if flat}
   {#each r.panels as p}
    <Draft title={p.name+' · '+p.net.toFixed(3)+' m² · ₹'+(p.paise/100).toFixed(2)}
     base={p.base} top={p.top} height={p.height} left={p.left}
     detail={'Edges L / R '+mm(p.edgeA)+' / '+mm(p.edgeB)+' mm · upper insets '+mm(p.left)+' / '+mm(p.right)+' mm'}/>
   {/each}
  {:else}
   <div class="faceCard">
    <Draft title="Front · inlet below" base={v.inWidth} top={v.outWidth} height={v.axial} left={r.left}
     detail={'Outlet centre · '+position(r.dx,'left','right')+'. Left / right insets '+mm(r.left)+' / '+mm(r.right)+' mm.'}/>
    <div class="bar" role="group" aria-label="Width alignment">
     {#each ['Left','Centre','Right','Free'] as choice}
      <button aria-pressed={v.lockX===choice} onclick={()=>set(choose('lockX',choice,v))}>{choice}</button>
     {/each}
    </div>
   </div>
   <div class="faceCard">
    <Draft title="Right side · front at left" base={v.inDepth} top={v.outDepth} height={v.axial} left={r.front}
     detail={'Outlet centre · '+position(r.dz,'towards front','towards back')+'. Front / back insets '+mm(r.front)+' / '+mm(r.back)+' mm.'}/>
    <div class="bar" role="group" aria-label="Depth alignment">
     {#each ['Front','Centre','Back','Free'] as choice}
      <button aria-pressed={v.lockZ===choice} onclick={()=>set(choose('lockZ',choice,v))}>{choice}</button>
     {/each}
    </div>
   </div>
  {/if}
 </div>
 <p>Negative insets extend past the inlet edge. Each alignment stays active as the ends resize. Selecting an opposing edge replaces that alignment. Undo restores the previous setting.</p>
 <div class="price">
  <b>{v.hoodMaterial} · {v.hoodGauge} mm</b>
  <p>{r.gross.toFixed(4)} m² + {v.hoodWaste}% extra · {r.bill.toFixed(4)} m² at ₹{(r.price/100).toFixed(2)}/m² · ₹{(r.total/100).toFixed(2)}</p>
  <p>Sheet settings are shared with Hood sheets. Four nominal faces only. Verify seams, tabs and allowances before cutting.</p>
 </div>
 {#if copy}
  <p>Copy sizes once from the hood opening ({copy.inWidth} × {copy.inDepth} mm) and the duct ({copy.outWidth} × {copy.outDepth} mm). Length and alignment stay unchanged.</p>
  <button onclick={()=>set(copy!)}>Copy end sizes</button>
 {:else}
  <p>To copy end sizes, choose a rectangular hood outlet and a square or rectangular duct. You can always enter the sizes manually.</p>
 {/if}
</section>
<style>
 section{display:block;background:white;border-radius:12px;padding:16px;min-width:0}
 .bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.faceCard .bar{margin:8px 0;justify-content:center}
 b{font:600 17px/1.4 system-ui;margin-right:auto}button{background:white;color:inherit;border:1px solid #bbc5c5;border-radius:7px;padding:10px;cursor:pointer;font:inherit}
 button[aria-pressed=true]{background:#1c2024;color:white}p{font:13px/1.55 system-ui;color:#49585b;margin:10px 0}
 .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,325px),1fr));gap:12px}
 .faceCard{min-width:0}.price{background:#f4f7f6;padding:14px 16px 4px;border-radius:10px;overflow-wrap:anywhere}
</style>
