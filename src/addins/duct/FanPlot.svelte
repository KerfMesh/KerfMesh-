<script lang="ts">
 import type {FanRow} from './fan-curves'
 import {displayFlow} from './air-fields'
 let {row,flow,pa,unit}:{row:FanRow;flow:number;pa:number;unit:string}=$props()
 const width=232,height=115
 const qMax=$derived(Math.max(flow,row.points[0].flow)*1.05)
 const pMax=$derived(Math.max(pa,row.points.at(-1)!.pa)*1.07)
 const x=(q:number)=>42+q/qMax*width
 const y=(p:number)=>14+height-p/pMax*height
 const end=$derived(pa>0?Math.min(qMax,flow*Math.sqrt(pMax/pa)):qMax)
 const curve=$derived(row.points.map(p=>x(p.flow)+','+y(p.pa)).join(' '))
 // Quadratic Bézier with zero initial slope gives P(Q)=Pd × (Q/Qd)² exactly.
 const system=$derived('M42 129 Q'+x(end/2)+' 129 '+x(end)+' '+y(pa*(end/flow)**2))
</script>
<figure>
 <svg viewBox="0 0 300 171" role="img" aria-label={'Fan and system curves · '+row.name}>
  {#each [0,.5,1] as tick}
   <line x1="42" x2="274" y1={y(tick*pMax)} y2={y(tick*pMax)}/>
   <line x1={x(tick*qMax)} x2={x(tick*qMax)} y1="14" y2="129"/>
   <text text-anchor="end" x="35" y={y(tick*pMax)+4}>{Math.round(tick*pMax)}</text>
   <text x={x(tick*qMax)} y="145">{Math.round(displayFlow(tick*qMax,unit))}</text>
  {/each}
  <text x="19" y="46">Pa</text>
  <text x="158" y="163">{unit}</text>
  <path d={system} stroke="#52616b" stroke-dasharray="5 3"/>
  <polyline points={curve} stroke="#056b5b"/>
  {#each row.points as p}<circle cx={x(p.flow)} cy={y(p.pa)} r="2.5" fill="#056b5b"/>{/each}
  {#if row.operating}
   <circle cx={x(row.operating.flow)} cy={y(row.operating.pa)} r="5" fill="#101a1c" stroke="white" stroke-width="1.5"/>
  {/if}
  <rect x={x(flow)-4} y={y(pa)-4} width="8" height="8" fill="white" stroke="#ae420c" stroke-width="2"/>
 </svg>
 <figcaption>
  <span class="fan">Fan</span><span class="system">System</span>
  <span class="design">Design</span>{#if row.operating}<span class="point">Operating</span>{/if}
 </figcaption>
</figure>
<style>
 figure{margin:0 auto;max-width:400px;width:100%}
 svg{display:block;width:100%}
 line{stroke:#d8e1e2}
 text{font:12px system-ui;fill:#344649}
 text:not([text-anchor]){text-anchor:middle}
 path,polyline{fill:none;stroke-width:2.3}
 figcaption,span{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px}
 figcaption{gap:5px 10px;font:12px/1.5 system-ui}
 span::before{content:"";display:inline-block;width:12px;border-top:3px solid #056b5b}
 .system::before{border-top:2px dashed #52616b}
 .design::before{width:7px;height:7px;border:2px solid #ae420c}
 .point::before{width:9px;height:9px;border:0;border-radius:50%;background:#101a1c}
</style>
