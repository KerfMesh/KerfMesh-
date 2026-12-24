<script lang="ts">
 import type {Studio} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import type {MemberReport} from '../../sdk/member'
 import Checks from './Checks.svelte'
 import Heatmap from './Heatmap.svelte'
 import Modes from './Modes.svelte'
 import Study from '../../sdk/ui/Study.svelte'
 import {spec,solve,display as fmt} from './model'
 let {studio,data}:{studio:Studio;data:StudyDoc}=$props()
 const views=['Bending moment','Shear force','Deflection'] as const
 type View=typeof views[number]
 let view=$state<View>('Bending moment')
 const X=(x:number,r:MemberReport)=>38+624*x/r.study.spanM
 function graph(r:MemberReport,v:View){
  const scale=v==='Bending moment'?r.bending.bendingNm:v==='Deflection'?r.sag.downM:r.shearN
  const dir=v==='Deflection'?1:-1
  const mid=v==='Shear force'?182:v==='Deflection'?120:248
  const gain=(v==='Shear force'?64:126)/(scale||1)
  const points=r.rows.flatMap(p=>{
   const vals=v==='Shear force'?[p.beforeN,p.afterN]:[v==='Deflection'?p.downM:p.bendingNm]
   return vals.map(n=>X(p.xM,r)+','+(mid+dir*gain*n))
  })
  return {mid,points:points.join(' ')}
 }
</script>
<Study {studio} {data} {spec}>
 {#snippet children(doc,_set,revision)}
  {const r=$derived(solve(doc))}
  {const path=$derived(graph(r,view))}
  <div class="card">
   <div class="views" role="group" aria-label="Response diagram">
    {#each views as v}<button aria-pressed={view===v} onclick={()=>view=v}>{v}</button>{/each}
   </div>
   <p>{fmt(r.input.spanM*1000)} mm span · {fmt(r.study.uniformNpm)} N/m including {fmt(r.selfNpm)} N/m self-weight</p>
   <svg viewBox="0 0 700 294" role="img" aria-label={view+' diagram, magnified to fit. Detailed values in the table below.'}>
    {#if r.study.uniformNpm}
     <path d="M38 39H662" stroke="#786f62"/>
     {#each Array(17) as _,i}<path transform={'translate('+(38+39*i)+' 39)'} d="M0 0V20M-3 15L0 20L3 15" stroke="#786f62" fill="none"/>{/each}
    {/if}
    <path d="M38 70H662" stroke="#272d33" stroke-width="8"/>
    <path d="M38 75L25 94H51Z M662 75L649 94H675Z M649 98H675" stroke="#272d33" stroke-width="2" fill="none"/>
    {#each r.study.points as p,i}
     <g transform={'translate('+X(p.atM,r)+' 0)'}>
      <path d="M0 32V62 M-6 54L0 62L6 54" stroke="#14191e" stroke-width="3" fill="none"/>
      <text y={i?29:13} text-anchor={X(p.atM,r)<150?'start':X(p.atM,r)>550?'end':'middle'}>{fmt(p.downN)} N</text>
     </g>
    {/each}
    <line x1="38" x2="662" y1={path.mid} y2={path.mid} stroke="#899096"/>
    <polygon points={'38,'+path.mid+' '+path.points+' 662,'+path.mid} fill="#dce6e9"/>
    <polyline points={path.points} stroke="#144758" stroke-width="2.4" fill="none"/>
    <text x="38" y="282">Pin · 0</text><text x="662" y="282" text-anchor="end">Roller · {fmt(r.input.spanM*1000)} mm</text>
   </svg>
   <p>Peak moment at {fmt(1000*r.bending.xM)} mm · peak deflection at {fmt(1000*r.sag.xM)} mm · peak shear {fmt(r.shearN)} N</p>
   <p>Resultant {fmt(r.forceN)} N {r.resultantM===null?'':'at '+fmt(1000*r.resultantM)+' mm from left'} · Diagram scaled to fit.</p>
  </div>
  <Heatmap result={r}/>
  <Modes result={r}/>
  {#key revision}<Checks result={r} {revision} signal={studio.signal}/>{/key}
  <div class="card">
   <strong>Section and support estimates</strong>
   <p>Peak bending stress {fmt(r.flexurePa/1e6)} MPa · Peak shear stress {fmt(r.shearPa/1e6)} MPa</p>
   <p>Mean seat pressure, left / right · {r.bearingPa?.map(n=>fmt(n/1e6)).join(' / ')} MPa</p>
   <p>{r.material.card.name} · {r.material.card.source} · rev {r.material.card.revision} · {fmt(r.massKg)} kg</p>
   <p>Confirm the selected material and loads before use. {r.limitations}</p>
   <details><summary>Numerical checks</summary>
    <p>Equilibrium residuals · {fmt(r.diagnostics.forceResidualN)} N and {fmt(r.diagnostics.momentResidualNm)} N·m</p>
    <p>Maximum difference from 128-interval curvature integration · {fmt(1000*r.diagnostics.gridErrorM)} mm</p>
    <p>64 to 128 interval change · {fmt(1000*r.diagnostics.differenceM)} mm</p>
   </details>
  </div>
 {/snippet}
</Study>
<style>
 .card{background:white;border:1px solid #dfe1e4;border-radius:12px;padding:16px;overflow-wrap:anywhere}
 .views{display:flex;gap:6px;flex-wrap:wrap}
 button{border-radius:7px;border:1px solid #ccc;padding:9px 12px;color:#191b1e;background:white;cursor:pointer;font:inherit}
 button[aria-pressed=true]{background:#191b1e;color:white}
 p{line-height:1.5;color:#495057;margin:9px 0 0}summary{margin-top:12px;cursor:pointer}
 svg{width:100%;margin-top:20px;display:block;font:14px system-ui}
 @media(max-width:800px){button{min-height:44px}svg{font-size:18px}}
</style>
