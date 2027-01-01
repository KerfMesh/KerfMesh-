<script lang="ts">
 import type {AirAnalysis} from './air-network'
 import {displayFlow} from './air-fields'
 let {analysis,unit}:{analysis:AirAnalysis;unit:string}=$props()
 const critical=$derived(analysis.paths.find(p=>p.id===analysis.critical))
</script>
{#if critical}
 <p role="status"><b>Critical path · {critical.id}</b><strong>{critical.totalPa.toFixed(2)} Pa</strong></p>
 {#each analysis.paths as p}
  <details>
   <summary>{p.id} · {+displayFlow(p.flow,unit).toFixed(2)} {unit}<b>{p.totalPa.toFixed(2)} Pa</b></summary>
   <div>Friction <span>{p.straightPa.toFixed(2)} Pa</span></div>
   <div>Fittings and terminal <span>{p.fittingsPa.toFixed(2)} Pa</span></div>
   <div>Other losses <span>{p.additionalPa.toFixed(2)} Pa</span></div>
   <div>Peak speed <span>{p.peakMps.toFixed(2)} m/s</span></div>
  </details>
 {/each}
 <p>Each path includes its shared sections. The largest path loss sets the estimate. Verify fitting data and equipment losses before fan selection.</p>
{:else}
 <p role="status">Needed for pressure · {analysis.missing.join(', ')}</p>
{/if}
<style>
 p{margin:0;line-height:1.5;color:#495355}
 p[role=status]{padding:10px;border-radius:9px;background:#edf5f3;color:#16483f}
 strong{display:block;font-size:22px}
 details{border-bottom:1px solid #dde3e4}
 summary{padding:12px 0;cursor:pointer;min-height:44px;box-sizing:border-box}
 summary b{float:right}div{display:flex;justify-content:space-between;gap:5px;padding:4px 0 8px;color:#37454a}
</style>
