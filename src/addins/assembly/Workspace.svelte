<script lang="ts">
 import {onMount} from 'svelte'
 import type {Studio} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import Study from '../../sdk/ui/Study.svelte'
 import {spec,fixture,providers} from './model'
 let {studio,data}:{studio:Studio;data:StudyDoc}=$props()
 let pending=$state.raw<{part:string;width:number;revision:number}>()
 onMount(()=>{
  const unregister=providers((part,width)=>{pending={part,width,revision:studio.inputs!.schema().revision}})
   .map(p=>studio.catalog.register(p))
  return ()=>unregister.forEach(remove=>remove())
 })
</script>
<Study {studio} {data} {spec}>
 {#snippet children(doc,set,revision)}
  {const r=$derived(fixture(doc,revision))}
  <section>
   <button onclick={()=>studio.open('Library')}>Jaw library</button>
   <h3>Sliding fixture · plan</h3>
   {#if pending&&pending.revision===revision}
    {const choice=$derived({part:pending!.part,width:pending!.width})}
    {const trial=$derived(fixture({...doc,values:{...doc.values,...choice}},revision))}
    {const gap=$derived(trial.clearance[2])}
    <div class="preview">
     <strong>Preview · {choice.part} · {choice.width} mm</strong>
     <p>Proposed {gap.status} {((gap.gapM||gap.overlapM)*1000).toFixed(2)} mm · Route {trial.service.resolved?'clear':'blocked'}. The plan below still shows the current fixture.</p>
     <button onclick={()=>{set(choice);pending=undefined}}>Apply jaw</button>
     <button onclick={()=>pending=undefined}>Cancel preview</button>
    </div>
   {/if}
   <svg viewBox="-25 -155 650 310" role="img" aria-label="Fixed guide and two sliding jaws, with the service crossing shown vertically">
    {#each r.occurrences as item,i}
     <rect x={item.box.min[0]*1000} y={item.box.min[1]*1000} width={(item.box.max[0]-item.box.min[0])*1000} height={(item.box.max[1]-item.box.min[1])*1000}
      fill={i===0?'#e1e5e7':r.clearance[2].status==='interference'?'#aa492b':'#294853'} stroke="#111"/>
     {#if i}
      <text x={item.world[12]*1000} y="-82" text-anchor="middle">{item.id}</text>
      <path d={'M'+item.world[12]*1000+' -74v35'} stroke="#172731"/>
     {/if}
    {/each}
    <path d={'M'+doc.values.routeX+' -140v280'} stroke={r.service.resolved?'#087d71':'#ba3f1c'} stroke-opacity=".7" stroke-width={Number(doc.values.bore)}/>
    <text x="0" y="128">Rail length 600 mm</text>
   </svg>
   <p>Both sliders follow the rail axis. The independent right copy has its own family and width. Applying a library part changes the family and its linked width.</p>
   {#each r.clearance as c}
    <p>{c.pair.join(' ↔ ')} · {c.status} · {((c.gapM||c.overlapM)*1000).toFixed(2)} mm</p>
   {/each}
   <p>Service · {(r.service.lengthM*1000).toFixed(1)} mm · {r.service.resolved?'Clear':'Blocked'} · Rectangular stock only. No contact forces.</p>
   <h3>Bill of materials</h3>
  </section>
 {/snippet}
</Study>
<style>
 section{background:white;padding:18px;border-radius:12px;border:1px solid #ddd}
 button{float:right;min-height:44px;padding:8px 12px;background:#202628;color:white;border:0;border-radius:8px;cursor:pointer}
 .preview{clear:both;background:#eff5f6;border-radius:8px;padding:12px;margin:22px 0 8px}
 .preview button{float:none;margin:0 8px 4px 0}
 h3{margin:9px 0}svg{width:100%;max-height:330px}text{font:16px system-ui}p{line-height:1.5}
</style>
