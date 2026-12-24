<script lang="ts">
 import type {Design} from './design'
 import {cabinetCuts} from './cutting'
 import {download} from './format'
 let {doc}:{doc:Design}=$props()
 const free=$derived(cabinetCuts(doc)),fixed=$derived(cabinetCuts(doc,true))
 function report(){
  download('Panel-layout.csv',[['Sheet','Panel','X mm','Y mm','Width mm','Height mm','Rotated'],
   ...free.cuts.map(p=>[p.sheet,p.id,p.x,p.y,p.widthMm,p.heightMm,p.turned?'Yes':'No']),
   ...free.oversize.map(p=>['Oversize',p.id,'','',p.widthMm,p.heightMm,''])].map(r=>r.join(',')).join('\r\n'))
 }
</script>
{#if free.cuts.length||free.oversize.length}
 <details>
  <summary>Cabinet sheet layout · {free.sheets} sheets{free.oversize.length?' · incomplete':''}</summary>
  <p>18 mm ply · 2440 × 1220 mm · 3 mm kerf. Proposed cabinets only. Areas follow budget allowances. Confirm grain, joints and hardware separately.</p>
  <p>{free.cuts.length} pieces placed · {(free.wasteMm2/1e6).toFixed(2)} m² unused including cuts. Estimate unchanged.</p>
  <p>Without rotation · {fixed.sheets} sheets · {fixed.oversize.length} oversize.</p>
  {#each free.oversize as part}<p role="alert">{part.id} exceeds sheet size. Choose larger stock or revise the cabinet.</p>{/each}
  {#each Array(Math.min(free.sheets,6)) as _,i}
   <svg viewBox="0 0 2440 1220" role="img" aria-label={'Panel sheet '+(i+1)}>
    <rect width="2440" height="1220" fill="#eee"/>
    {#each free.cuts.filter(c=>c.sheet===i+1) as c,j}
     <rect x={c.x} y={c.y} width={c.widthMm} height={c.heightMm} fill={j%2?'#bec8ca':'#788b91'} stroke="white" stroke-width="6"><title>{c.id}</title></rect>
    {/each}
   </svg>
  {/each}
  {#if free.sheets>6}<p>First six sheets shown. CSV includes all sheets.</p>{/if}
  <button class="wide" onclick={report}>Export panel layout</button>
 </details>
{/if}
<style>svg{display:block;width:100%;margin:6px 0}</style>
