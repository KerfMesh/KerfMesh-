<script lang="ts">
 import {directions,type Direction} from './directions'
 import type {Item} from './design'
 import {loadCase} from './stability'
 let {part,travel}:{part:Item;travel:number}=$props()
 let direction=$state<Direction>()
 const r=$derived(loadCase(part,travel,direction))
 const mm=(v:number)=>(v*1000).toFixed(1)+' mm'
 const n=(v:number)=>v.toFixed(1)+' N'
</script>
<div class="eyebrow">Static support estimate</div>
<div class="cases" role="group" aria-label="Static load direction">
 <button aria-pressed={!direction} onclick={()=>direction=undefined}>Weight</button>
 {#each directions as dir}
  <button aria-pressed={direction===dir} onclick={()=>direction=dir}>{dir}</button>
 {/each}
</div>
<div class="summaryLoad">
 <svg viewBox="-60 -60 120 120" role="img" aria-label="Support rectangle and vertical resultant in local plan">
  {const scale=$derived(49/Math.max(r.spanX/2,r.spanZ/2,Math.abs(r.loadX),Math.abs(r.loadZ)))}
  <rect x={-scale*r.spanX/2} y={-scale*r.spanZ/2} width={scale*r.spanX} height={scale*r.spanZ} fill="#f8f8f8" stroke="#555"/>
  <path d="M-5 0h10M0 -5v10" stroke="#555"/>
  <circle cx={scale*r.loadX} cy={scale*r.loadZ} r="4" fill={r.status==='inside'?'#18675d':'#ab4127'}/>
 </svg>
 <div>
  <b>{r.status==='inside'?'Inside base':r.status==='edge'?'At tipping edge':'Outside base'}</b>
  <p>Edge margin {mm(r.margin)}<br/>Weight {n(r.weight)}</p>
 </div>
</div>
{#if direction}
 <p>Plan push {n(part.pushForce)} at {mm(r.heightM)}. Friction margin {n(r.frictionMargin)}.</p>
 {#if r.frictionMargin<0}<p class="warn">Push exceeds assumed static friction. Sliding can change the result.</p>{/if}
{/if}
{#if r.status==='inside'&&r.frictionMargin>=0}
 <p>Rear {n(r.along.left)} · Front {n(r.along.right)}<br/>Left {n(r.across.left)} · Right {n(r.across.right)}</p>
{:else}
 <p class="warn">Two-sided static support cannot be assumed under this load.</p>
{/if}
<p>Local plan, front down. Dot shows the required support point. Each pair shares the full weight. Base {mm(r.spanX)} × {mm(r.spanZ)}.</p>
{#if part.kind==='Cabinet'}
 <p>Centre of mass shifts forward {mm(r.comZ)}. Mass includes a 4 kg drawer. Payload adds to it.</p>
{/if}
<p>Illustrative rectangular base and centred mass. No anchors, impacts, open-door weight shift or strength checks. This is a separate static estimate. Actual stability is unverified.</p>
<style>
 .summaryLoad,.cases{display:flex;gap:5px;align-items:center}
 .cases{flex-wrap:wrap}
 .cases button{flex:1;border:1px solid #ccc;padding:6px;justify-content:center;font-size:12px;min-height:34px}
 .cases button[aria-pressed=true]{background:#212121;color:white}
 .summaryLoad{margin-top:10px;font-size:13px}
 .summaryLoad svg{width:35%;max-width:104px}
 .summaryLoad p{margin:5px 0}
 .warn{color:#a0381b}
</style>
