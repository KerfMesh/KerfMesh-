<script lang="ts">
 import type {Studio} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import Study from '../../sdk/ui/Study.svelte'
 import {spec,network} from './model'
 let {studio,data}:{studio:Studio;data:StudyDoc}=$props()
 let active=$state(0)
</script>
<Study {studio} {data} {spec}>
 {#snippet children(doc)}
  {const r=$derived(network(doc))}
  {const line=$derived(r.lines[active])}
  <section>
   <h3>Service plan · {line.id}</h3>
   {#each r.lines as l,i}<button aria-pressed={active===i} onclick={()=>active=i}>{l.id}</button>{/each}
   <svg viewBox={'0 0 '+r.space.plan.width+' '+r.space.plan.depth} role="img" aria-label={line.id+' route in plan, '+(line.resolved?'clear':'blocked')}>
    {#each r.obstacles as o}
     <rect x={o.min[0]} y={o.min[2]} width={o.max[0]-o.min[0]} height={o.max[2]-o.min[2]} fill={line.blockers.includes(o.id)?'#c98161':'#d4d9dd'}/>
    {/each}
    <polyline points={line.points.map(p=>[p[0],p[2]].join(',')).join(' ')} fill="none" stroke={line.resolved?'#176267':'#912000'} stroke-width={line.diameter/1000}/>
    {#each line.points as p}<circle cx={p[0]} cy={p[2]} r={Math.max(.045,line.diameter/2000)} fill="#14262c"/>{/each}
   </svg>
   <p>{line.resolved?'Clear route':'Blocked route'} · Centre height {line.y.toFixed(2)} m · {line.bends} bends</p>
   <p>{r.method} Endpoints are 300 mm inside each side wall. Check connections on site.</p>
   {#if r.cost}
    <h3>Materials</h3>
    {#each r.cost.rows as row}<p>{row.sku} · {row.bill!.toFixed(2)} {row.unit} · ₹{(row.cost!/100).toFixed(2)}</p>{/each}
   {/if}
  </section>
 {/snippet}
</Study>
<style>
 section{padding:18px;background:#fff;border:1px solid #ddd;border-radius:12px}
 svg{background:#f6f8f9;width:100%;max-height:360px;border:1px solid #839198;display:block;margin:14px 0}
 button{background:white;border:1px solid #acb5bb;padding:10px 15px;border-radius:8px;min-height:44px;cursor:pointer;margin:3px}
 button[aria-pressed=true]{background:#202426;color:white}h3{margin:6px 0}p{line-height:1.5}
</style>
