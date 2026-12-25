<script lang="ts">
 import {untrack} from 'svelte'
 import {drawing,shopExample} from './site-plan'
 import {siteMesh} from './site-mesh'
 import type {Changes,Studio} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import CameraPlacement from '../../sdk/ui/CameraPlacement.svelte'
 import Orbit from './Orbit.svelte'
 import SitePlan from './SitePlan.svelte'
 import SiteTracking from './SiteTracking.svelte'
 import SiteTools from './SiteTools.svelte'
 let {doc,set,studio}:{doc:StudyDoc;set:(c:Changes)=>void;studio:Studio}=$props()
 let view=$state(untrack(()=>doc.values.station==='Run'?'Plan':'3D'))
 const s=$derived(drawing(doc))
 const showExample=$derived(!s.parts.length&&!doc.room&&s.v.column==='Off')
 const geometry=$derived(siteMesh(s))
 function example(){
  set(shopExample(doc))
  view='3D'
 }
 function update(changes:Changes){
  if(!studio.inputs)throw Error('Open this drawing before editing.')
  studio.inputs.apply(studio.inputs.propose(changes))
 }
</script>
{#snippet tools()}
 <SiteTools {doc} {s} set={update}/>
{/snippet}
{#snippet tracked(fallback:(e:unknown)=>void)}
 {#key [s.v.width,s.v.depth,s.v.height].join('/')}
  <SiteTracking tracker={studio.tracker!} {s} {fallback} {set}>{@render tools()}</SiteTracking>
 {/key}
{/snippet}
<section>
 <div class="row">
  <strong>Site drawing</strong>
  {#each ['Plan','3D','Place in camera'] as label}
   <button aria-pressed={view===label} onclick={()=>view=label}>{label}</button>
  {/each}
 </div>
 {#if showExample&&view!=='Place in camera'}
  <div class="row sample">
   <button onclick={example}>Try shop example</button>
   <p>Load a 6 × 4 m room with a column, hood and grill. Undo restores your settings.</p>
  </div>
 {/if}
 {#if view==='Place in camera'}
  <CameraPlacement appLink="/?app=kerfmesh.duct&site=start" camera={studio.camera} tracked={studio.tracker?tracked:undefined}
   model={()=>geometry} fields={[]} value={id=>Number(doc.values[id])} edit={(id,n)=>set({[id]:n})}>
   {@render tools()}
  </CameraPlacement>
 {:else}
  {#if view==='Plan'}
   {@render tools()}
   <SitePlan {s}/>
  {:else}<Orbit {doc} {geometry}/>{/if}
  <p>Endpoint · {s.end[0].toFixed(3)} m from left · {s.end[2].toFixed(3)} m from back · {s.level.toFixed(3)} m high</p>
  {#if view==='3D'}{@render tools()}{/if}
 {/if}
 {#if s.supports.length}
  <details>
   <summary>Mounting schedule · {s.supports.length} pairs of rods</summary>
   <p>Candidate positions from the left and back walls. Nominal rod length to the underside of the duct is {s.v.ceilingGap+s.p.height} mm. Check fittings, brackets, fixings and load capacity on site.</p>
   {#each s.supports as h}
    <p>{h.id} · X {h.x.toFixed(3)} m · Z {h.z.toFixed(3)} m · {h.blockers.length?'Blocked':'Check attachment'}</p>
   {/each}
  </details>
 {/if}
 <footer>
  <b>Save the whole drawing</b>
  <p>Use Save for a .kmduct file. Reopen it from Apps → Open project, then choose Place in camera to match the same room. The video is never saved.</p>
  <p>Preliminary centreline estimate with standard elbow and support rates. Check actual bend deductions, hangers, clearances and grill ventilation before fabrication.</p>
 </footer>
</section>
<style>
 section{background:white;border-radius:12px;padding:14px;min-width:0;display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
 .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
 .sample{align-items:center;background:#f0f5f4;border-radius:10px;padding:10px}
 .sample button{font-weight:600;border-color:#b0c9c7}.sample p{flex:1 1 190px}
 summary{cursor:pointer;font-weight:600;padding:8px 0}
 strong{margin-right:auto;font-size:16px}
 button{background:white;color:#161b1d;font:inherit;cursor:pointer;min-height:42px;border:1px solid #c5c9cc;border-radius:8px;padding:7px 11px}
 button[aria-pressed=true]{background:#182123;color:#fff}
 p{margin:3px 0;color:#535d60;font:13px/1.5 system-ui}
 footer{background:#f2f5f4;padding:12px;border-radius:9px}
 @media(max-width:520px){strong{width:100%}button{flex:auto}section{padding:10px}}
</style>
