<script lang="ts">
 import type {Design} from './design'
 import {schedule,wallCSV,snapshot} from './room-report'
 import {planSVG} from './plan'
 import {download,precision as f} from './format'
 let {doc,disabled,revision}:{doc:Design;disabled:boolean;revision:number}=$props()
 const s=$derived(schedule(doc))
</script>
<button class="wide" {disabled} onclick={()=>download('Room-plan.svg',planSVG(doc))}>Export measured plan</button>
<p>{doc.room.shape} · {f(s.floor)} m² floor · {f(s.wall)} m² paintable wall</p>
<details class="alignBox">
 <summary>Wall elevations and trim</summary>
 <p>{f(s.perimeter)} m perimeter · {f(s.skirting)} m skirting excluding door · {f(s.floor)} m² ceiling</p>
 {#each s.walls as w}
  <div class="costrow"><b>{w.id} · {f(w.width)} m</b><span>{f(w.area)} m² net</span></div>
  {#if w.opening}
   {const o=$derived(w.opening)}
   <svg viewBox={'0 0 '+w.width+' '+w.height} role="img" aria-label={w.id+' elevation with '+o.kind}>
    <rect width={w.width} height={w.height} fill="#dddcd6"/>
    <rect x={o.left} y={w.height-o.height-o.bottom} width={o.width} height={o.height} fill="white" stroke="#292e2d" stroke-width=".035"/>
   </svg>
   <p>{o.kind} · {f(o.width)} × {f(o.height)} m · offset {f(o.left)} m · sill {f(o.bottom)} m</p>
  {/if}
 {/each}
 <button class="wide" {disabled} onclick={()=>download('Wall-schedule.csv',wallCSV(doc))}>Export wall schedule</button>
</details>
<details class="alignBox">
 <summary>Floor use and clearances</summary>
 <p>Existing {f(s.existing)} m² · proposed {f(s.proposed)} m² · unoccupied {f(s.free)} m². Based on footprints. Allow extra space for movement.</p>
 {#each s.items as item}
  <div class="costrow"><b>{item.name}</b><span>{Math.round(1000*item.gap)} mm · {item.label}</span></div>
 {/each}
</details>
<details class="alignBox">
 <summary>Send to Duct Planner or Home Designer</summary>
 <p>Export dimensions, openings, revision and furniture bounds. Choose Import room in Home Designer or Duct Planner. Pricing, finishes and scan readings stay here.</p>
 <button class="wide" {disabled} onclick={()=>download('Room.kmspace',snapshot(doc,revision))}>Export room snapshot</button>
</details>
<style>svg{display:block;max-height:100px;max-width:100%;margin:6px auto}</style>
