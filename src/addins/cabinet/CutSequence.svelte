<script lang="ts">
 import {passes,remnants} from './sequence'
 import type {build} from './model'
 let {result}:{result:ReturnType<typeof build>}=$props()
 let index=$state(0)
 const plan=$derived(result.nesting),v=$derived(result.v),steps=$derived(plan.operations),step=$derived(steps[index])
 const fmt=(n:number)=>+n.toFixed(3)
 function download(name:string,body:string){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([body],{type:'text/csv'}))
  a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
</script>
<div class="summary">
 <b>{plan.trials} plans compared</b>
 <p>{plan.baselineSheets} sheets using largest area first → {plan.sheets} selected · {fmt(plan.utilization*100)}% of trimmed stock used by panels.</p>
 {#if result.savingPaise!==null&&result.savingPaise>0}
  <p>₹{(result.savingPaise/100).toLocaleString('en-IN')} less for stock at the current sheet rate.</p>
 {/if}
 <p>Trim {fmt(result.trim)} m² · kerf {fmt(plan.kerfMm2/1e6)} m² · remaining pieces {fmt(plan.remnantMm2/1e6)} m².</p>
 <p>Area lower bound {plan.areaLowerBound} sheets. Layout ranked by sheet count, cuts, largest offcut and kerf. No guarantee of optimality.</p>
</div>
{#if plan.oversize.length}
 <p role="alert">Partial layout. Resolve oversize panels for a full sequence and quote.</p>
{:else}
 <details>
  <summary>Cut sequence · {steps.length} passes</summary>
  {#if step}
   {const p=$derived(step.parent)}
   {const x=$derived(step.axis==='X')}
   <div class="nav">
    <button disabled={!index} onclick={()=>index--}>Previous cut</button>
    <span aria-live="polite">{index+1} of {steps.length}</span>
    <button disabled={index===steps.length-1} onclick={()=>index++}>Next cut</button>
   </div>
   <p>Sheet {step.sheet} · {step.part} · {step.axis} {fmt(step.atMm+v.margin)} mm · travel {fmt(step.lengthMm)} mm</p>
   <svg viewBox={'0 0 '+v.stockW+' '+v.stockH} role="img" aria-label={'Cut '+(index+1)+' for '+step.part}>
    <rect width={v.stockW} height={v.stockH} fill="#e9ebed"/>
    <g transform={'translate('+v.margin+' '+v.margin+')'}>
     {#each steps.slice(0,index).filter(s=>s.sheet===step.sheet) as s}
      <line x1={s.axis==='X'?s.atMm:s.parent.x} y1={s.axis==='X'?s.parent.y:s.atMm}
       x2={s.axis==='X'?s.atMm:s.parent.x+s.lengthMm} y2={s.axis==='X'?s.parent.y+s.lengthMm:s.atMm}
       stroke="#6b7074" stroke-width="3"/>
     {/each}
     <rect x={p.x} y={p.y} width={p.w} height={p.h} fill="#c5dcd8" stroke="#395658" stroke-width="4"/>
     <line x1={x?step.atMm:p.x} y1={x?p.y:step.atMm} x2={x?step.atMm:p.x+step.lengthMm} y2={x?p.y+step.lengthMm:step.atMm}
      stroke="#a64316" stroke-width="9" stroke-dasharray="24 12"/>
    </g>
   </svg>
   <p>Shaded blank {fmt(p.w)} × {fmt(p.h)} mm. The dashed line marks the near edge of the cut. Positions include trim from the original top-left. Loss inside blank {fmt(step.lossMm)} mm.</p>
   <button onclick={()=>download('Cabinet-passes',passes(plan,v.margin))}>Export passes</button>
  {/if}
  <p>Planning dimensions only. Excludes trim cuts, fixturing, blade compensation and machine constraints.</p>
 </details>
 <details>
  <summary>Remaining pieces · {plan.remnants.length}</summary>
  {#each plan.remnants.slice(0,8) as r,i}
   <p>{i+1} · Sheet {r.sheet} · {fmt(r.w)} × {fmt(r.h)} mm · {fmt(r.w*r.h/1e6)} m²</p>
  {/each}
  <p>Showing up to eight largest pieces. Check dimensions and grain before reuse. No resale credit assumed.</p>
  <button onclick={()=>download('Cabinet-offcuts',remnants(plan,v.margin))}>Export all offcuts</button>
 </details>
{/if}
<style>
 .summary{padding:12px 14px;background:#f1f4f5;border-radius:8px}
 p{color:#49545a;line-height:1.45;margin:6px 0}
 summary{cursor:pointer;padding:11px 0;font-weight:600}
 .nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
 button{min-height:40px;border-radius:7px;border:1px solid #999;color:#222;background:white;padding:8px 10px;cursor:pointer}
 button:disabled{opacity:.5}svg{display:block;max-height:300px;width:100%;margin:12px 0}
</style>
