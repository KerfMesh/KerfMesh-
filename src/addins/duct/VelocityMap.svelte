<script lang="ts">
 import type {Site} from './site-plan'
 import type {AirAnalysis} from './air-network'
 import {displayFlow} from './air-fields'
 import {velocityPlan,velocitySections} from './air-velocity'
 let {site,analysis,unit}:{site:Site;analysis:AirAnalysis;unit:string}=$props()
 const rows=$derived(velocitySections(site,analysis))
 const peak=$derived(Math.max(...rows.map(r=>r.speedMps)))
 const plan=$derived(velocityPlan(site,rows))
 const flow=(q:number)=>+displayFlow(q,unit).toFixed(2)
</script>
{#if rows.length}
 <div class="velocity">
  <div class="head" role="status"><b>Peak {peak.toFixed(2)} m/s</b><span>Target {site.v.target} m/s</span></div>
  <svg viewBox="0 0 296 180" role="img" aria-label="Duct velocity map">
   <rect x={plan.room.x} y={plan.room.y} width={plan.room.width} height={plan.room.height} rx="3" fill="#f4f7f8" stroke="#c3cfd2"/>
   {#each plan.lines as line}
    <g class={{over:line.r.over}}>
     <title>{line.r.label} · {line.r.speedMps.toFixed(2)} m/s · {flow(line.r.flow)} {unit}</title>
     <polyline points={line.points} stroke="currentColor" stroke-width="7"/>
     {#if line.r.over}<polyline points={line.points} stroke="#fff" stroke-width="1.5" stroke-dasharray="3 6"/>{/if}
    </g>
   {/each}
   {#each plan.lines as line}
    {#if line.ring}<circle class={{over:line.r.over}} cx={line.cx} cy={line.cy} r="5" fill="white" stroke="currentColor" stroke-width="3"/>{/if}
   {/each}
   {#each plan.tags as tag}
    <text x={tag.x} y={tag.y} dy=".34em">{tag.value}</text>
   {/each}
  </svg>
  <div class="key"><span>Within target</span><span class="over">↑ Above target</span></div>
  <table aria-label="Velocity by section">
   <thead><tr><th>Section</th><th>{unit}</th><th>m/s</th></tr></thead>
   <tbody>
    {#each rows as row}
     <tr>
      <th scope="row">{row.label}{row.drop?' + drop':''}</th>
      <td>{flow(row.flow)}</td>
      <td class={{over:row.over}}>{row.over?'↑ ':''}{row.speedMps.toFixed(2)}</td>
     </tr>
    {/each}
   </tbody>
  </table>
  <p>Sections are listed from the fan toward the outlets. Rings mark vertical runs and drops. Tapers show peak speed.</p>
 </div>
{:else}
 <p role="status">Velocity unavailable · {analysis.missing.join(', ')||'Check the outlet flows and drawing.'}</p>
{/if}
<style>
 .velocity{display:grid;min-width:0;gap:6px;font:13px/1.45 system-ui;font-variant-numeric:tabular-nums}
 .head,.key{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
 .head b{font-size:15px}
 svg{display:block;width:100%;max-width:430px;justify-self:center}
 polyline{fill:none;stroke-linecap:round;stroke-linejoin:round}
 text{fill:#172426;text-anchor:middle;font:650 13px system-ui;paint-order:stroke;stroke:white;stroke-width:3px;stroke-linejoin:round}
 g,circle,.key span,td:last-child{color:#006965}
 .velocity .over{color:#ad3a12}
 .key{justify-content:center;gap:16px}
 .key span:before{content:'';display:inline-block;width:14px;border-top:4px solid currentColor;vertical-align:middle;margin-right:5px}
 .key .over:before{border-top-style:dashed}
 table{width:100%;border-collapse:collapse;table-layout:fixed;font:inherit}
 th,td{padding:5px 0;border-bottom:1px solid #dde4e5;text-align:right;overflow-wrap:anywhere}
 th:first-child{text-align:left;width:44%}
 tbody th{font-weight:450}
 td:last-child{font-weight:650}
 p{margin:0;color:#435c60;font:13px/1.45 system-ui}
</style>
