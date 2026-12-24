<script lang="ts">
 import type {MemberReport} from '../../sdk/member'
 import {bendingModes} from '../../sdk/beam-report'
 import {display as fmt} from './model'
 let {result}:{result:MemberReport}=$props()
 let index=$state(0)
 const response=$derived(bendingModes(result)),mode=$derived(response.modes[index])
 const path=$derived(mode.samples.map((p,i)=>(30+i*640/96)+','+(92-70*p.relative)).join(' '))
</script>
<section>
 <h3>Bending modes</h3>
 <div role="group" aria-label="Bending mode">
  {#each response.modes as m,i}
   <button aria-pressed={i===index} onclick={()=>index=i}>Mode {m.order} · {fmt(m.hz)} Hz</button>
  {/each}
 </div>
 <svg viewBox="0 0 700 184" role="img" aria-label={'Mode '+mode.order+' relative displacement, '+mode.nodesM.length+' interior nodes'}>
  <path d="M30 92H670" stroke="#979c9e" stroke-dasharray="6 6"/>
  <polyline points={path} stroke="#184b58" stroke-width="3" fill="none"/>
  {#each [0,...mode.nodesM,result.study.spanM] as x}
   <circle cx={30+640*x/result.study.spanM} cy="92" r="5" fill="#171717"/>
  {/each}
 </svg>
 <p>Relative shape · {mode.nodesM.length?'Internal nodes from left, mm · '+mode.nodesM.map(x=>fmt(1000*x)).join(' / '):'No internal nodes'} · {fmt(response.massPerM)} kg/m</p>
 <p>{response.limitations}</p>
 <details><summary>Compare discrete frequencies</summary>
  {#each mode.grids as g}
   <p>{g.intervals} intervals · {fmt(g.discreteHz)} Hz · {fmt(g.errorHz)} Hz below the analytical value</p>
  {/each}
 </details>
</section>
<style>
 section{background:white;border:1px solid #dedfe2;border-radius:12px;padding:16px}
 h3{margin:0 0 8px}svg{display:block;width:100%;max-height:200px;margin:8px 0;background:#f7f8f8;border-radius:8px}
 button{cursor:pointer;font:inherit;border:1px solid #b9bcbe;border-radius:8px;color:#191b1e;background:white;padding:9px 12px;min-height:44px;margin:4px 4px 4px 0}
 button[aria-pressed=true]{background:#191b1e;color:white}
 p{line-height:1.45;color:#474e55;margin:8px 0}summary{cursor:pointer;padding:8px 0}
</style>
