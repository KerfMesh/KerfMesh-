<script lang="ts">
 import {stressField} from '../../sdk/beam-report'
 import type {MemberReport} from '../../sdk/member'
 import {display as fmt} from './model'
 let {result}:{result:MemberReport}=$props()
 const map=$derived(stressField(result))
 const stations=$derived(map.stationsM.map(x=>x*640/result.study.spanM))
 const edge=(i:number)=>i===0?0:(stations[i-1]+stations[i])/2
 function colour(stress:number){
  const t=Math.min(1,Math.abs(stress)/(map.maximumPa||1))
  const rgb=stress<0?[24,80,116]:[172,63,29]
  return 'rgb('+rgb.map(c=>Math.round(248+(c-248)*t)).join(',')+')'
 }
</script>
<section>
 <h3>Stress heatmap</h3>
 <p>Top · compression (−) in blue. Bottom · tension (+) in orange.</p>
 <svg viewBox="0 0 640 126" role="img" aria-label={'Bending stress from minus to plus '+fmt(map.maximumPa/1e6)+' MPa, zero along the centre'}>
  {#each map.fibres as fibre,j}
   {#each fibre.stressPa as stress,i}
    <rect x={edge(i)} y={14*j} width={(i===stations.length-1?640:edge(i+1))-edge(i)} height="14" fill={colour(stress)}>
     <title>X {fmt(1000*map.stationsM[i])} mm · Y {fmt(fibre.yM*1000)} mm · {fmt(stress/1e6)} MPa</title>
    </rect>
   {/each}
  {/each}
  <path d="M0 63H640" stroke="#717171" stroke-dasharray="4 6"/>
 </svg>
 <p>Peak ±{fmt(map.maximumPa/1e6)} MPa at {fmt(map.peakM*1000)} mm from left. Each diagram uses its own scale. Report includes all nine rows of stress values.</p>
 <b>{map.material.status}</b>
 <p>{map.material.limits}</p>
 {#each map.material.references as ref}
  <a href={ref.url} target="_blank" rel="noreferrer">{ref.property==='modulusPa'?'Modulus reference':'Density reference'} ↗</a>
 {/each}
</section>
<style>
 section{background:#fff;border:1px solid #dfe1e4;border-radius:12px;padding:16px}
 h3{margin:0}p{color:#474e55;margin:8px 0;line-height:1.5}
 svg{display:block;width:100%;shape-rendering:crispEdges}
 a{display:inline-block;padding:10px 12px 10px 0;color:#174758}
</style>
