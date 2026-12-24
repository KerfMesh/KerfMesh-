<script lang="ts">
 import type {Studio} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import Study from '../../sdk/ui/Study.svelte'
 import {spec,study} from './model'
 let {studio,data}:{studio:Studio;data:StudyDoc}=$props()
</script>
<Study {studio} {data} {spec}>
 {#snippet children(doc)}
  {const r=$derived(study(doc))}
  <section>
   <h3>Wall conduction</h3>
   <p>{r.wall.method}. Positive heat leaves the room. Vary the temperature difference in the range below.</p>
   <p>Resistance {+r.wall.resistanceM2KW.toPrecision(5)} m²K/W</p>
  </section>
  <section>
   <h3>Ventilation</h3>
   <p>{r.duct.method} Vary shutoff pressure. Density 1.2 kg/m³ · Darcy 0.02 · terminal K 1.</p>
   <p>Operating pressure {+r.duct.point.pressurePa.toPrecision(5)} Pa · Imbalance {+r.duct.residualPa.toPrecision(3)} Pa</p>
  </section>
  <section>
   <h3>Roof light</h3>
   <p>{r.sky.method} Vary exterior light. The chart shows relative illuminance as the sensor moves away from the aperture.</p>
   <svg viewBox="0 0 540 96" role="img" aria-label="Relative daylight from zero to five aperture radii below the opening">
    <path d="M15 6V86H525" stroke="#999" fill="none"/>
    <polyline points={Array.from({length:101},(_,i)=>[15+5.1*i,86-80/(1+(i/20)**2)].join(',')).join(' ')} fill="none" stroke="#15627b" stroke-width="2"/>
    {#if r.sky.boundary.heightM<=5*r.sky.boundary.radiusM}
     <circle cx={15+102*r.sky.boundary.heightM/r.sky.boundary.radiusM} cy={86-80*r.sky.fraction} r="5" fill="#172731"/>
    {/if}
   </svg>
   <p>0 to 5 radii · Current distance {+(r.sky.boundary.heightM/r.sky.boundary.radiusM).toPrecision(4)} radii · Sky fraction {+(r.sky.fraction*100).toPrecision(4)}%</p>
  </section>
 {/snippet}
</Study>
<style>
 section{padding:18px;margin-bottom:10px;background:white;border-radius:12px;border:1px solid #ddd}
 h3,p{margin:0 0 6px}p{line-height:1.5;color:#414c51}svg{width:100%}
</style>
