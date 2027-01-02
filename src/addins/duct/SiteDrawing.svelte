<script lang="ts">
 import ShareDesign from '../../sdk/ui/ShareDesign.svelte'
 import type {PlanLayer} from './plan-calibration'
 import ShopLoader from './ShopLoader.svelte'
 import Quote from './Quote.svelte'
 import type {Tool} from './workflow'
 import {untrack} from 'svelte'
 import {drawing,shopExample} from './site-plan'
 import {editedSite,previewTurn,type Draft} from './elbow'
 import {routes} from './guides'
 import {siteMesh} from './site-mesh'
 import type {Changes,Studio} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import CameraPlacement from '../../sdk/ui/CameraPlacement.svelte'
 import BlowerPanel from './BlowerPanel.svelte'
 import Orbit from './Orbit.svelte'
 import SiteTracking from './SiteTracking.svelte'
 import SiteTools from './SiteTools.svelte'
 let {doc,set,studio,ticket,fresh,floor,replaceFloor}:{floor?:PlanLayer;replaceFloor:(next?:PlanLayer)=>void;fresh:boolean;ticket?:{panel:Tool;done:()=>void};doc:StudyDoc;set:(c:Changes)=>void;studio:Studio}=$props()
 let demo=$state(untrack(()=>fresh&&new URLSearchParams(location.search).get('site')==='balance'&&Number(doc.values.legCount)>0))
 let hidden=$state(false)
 function initialEditor(){
  if(!fresh)return
  const start=new URLSearchParams(location.search).get('site')
  if(start==='pdf'&&!floor)return start
  if(start==='fabrication')return start
  if(demo)return 'air'
 }
 let editor=$state<'route'|'branch'|'air'|'pdf'|'fabrication'|undefined>(untrack(initialEditor))
 function align(layer:PlanLayer,c:Changes){
  if(Object.keys(c).some(id=>c[id]!==doc.values[id]))update(c)
  replaceFloor(layer)
  hidden=false;editor=undefined;view='Plan';panel='Pipe'
 }
 let editing=$state(untrack(()=>new URLSearchParams(location.search).get('site')==='blower'&&doc.values.blower!=='Off'))
 let panel=$state(untrack(()=>doc.values.station!=='Run'?'Hood':doc.values.legCount?'Elbow':'Pipe'))
 let view=$state(untrack(()=>{
  if(fresh&&new URLSearchParams(location.search).get('feature')==='duct-preview')return '3D'
  return doc.values.station==='Run'?'Plan':'3D'
 }))
 let draft=$state.raw<Draft>()
 const viewIcons:Record<string,string>={
  Plan:'M3 3H21V21H3ZM3 12H10V3M13 21V14H17',
  '3D':'M12 2L22 7.5V17L12 22L2 17V7.5ZM2 7.5L12 13L22 7.5M12 13V22',
  'Place in camera':'M3 6H8L10 3H14L16 6H21V20H3ZM16 13A4 4 0 1 0 8 13A4 4 0 0 0 16 13'
 }
 const original=$derived(drawing(doc))
 const s=$derived(editedSite(doc,original,draft))
 const routing=$derived(panel==='Elbow'||panel==='Pipe')
 const chosen=$derived(draft?.base===doc||s.prior!==s.v.nextWay)
 const guides=$derived(routing&&view!=='Place in camera'?routes(doc,s,chosen):undefined)
 const preview=$derived(routing?previewTurn(doc,s,chosen):undefined)
 const proposal=$derived(preview?.problem||s.prior===s.v.nextWay?undefined:preview?.site)
 const showExample=$derived(!s.parts.length&&!doc.room&&s.v.column==='Off')
 const geometry=$derived(siteMesh(s,true,proposal))
 function example(){
  set(shopExample(doc))
  view='3D';panel='Hood'
 }
 function update(changes:Changes){
  if(!studio.inputs)throw Error('Open this drawing before editing.')
  studio.inputs.apply(studio.inputs.propose(changes))
 }
</script>
{#snippet tools()}
 <SiteTools floor={hidden?undefined:floor} reroute={()=>editor='route'} {ticket} undo={()=>studio.inputs?.undo()} {doc} {s} set={update} plan={view==='Plan'} bind:panel bind:draft {preview} {guides}
  orbit={view==='3D'?orbitView:undefined}/>
{/snippet}
{#snippet orbitView(pick:(way:string)=>void)}
 <Orbit {doc} {geometry} {guides} {pick}/>
{/snippet}
{#snippet tracked(fallback:(e:unknown)=>void)}
 <SiteTracking tracker={studio.tracker!} {s} {proposal} {fallback} set={update} {doc}>{@render tools()}</SiteTracking>
{/snippet}
<section data-km-compact>
 {#if editor==='fabrication'}
  <ShopLoader {studio} v={original.v} site={original} close={()=>editor=undefined}/>
 {:else if editor==='pdf'}
  {#await import('./PdfPanel.svelte')}
   <p role="status">Opening plan tools…</p>
  {:then component}
   <component.default v={original.v} active={!!floor} apply={align} close={()=>editor=undefined}
    remove={()=>{replaceFloor();editor=undefined}}/>
  {:catch}
   <p role="alert">Plan tools unavailable. Check your connection.</p>
   <button onclick={()=>editor=undefined}>Close</button>
  {/await}
 {:else if editor==='air'}
  {#await import('./AirPanel.svelte')}
   <p role="status">Opening airflow tools…</p>
  {:then component}
   <component.default {doc} base={original} {studio} {demo} apply={update} close={()=>{demo=false;editor=undefined}}/>
  {:catch}
   <p role="alert">Airflow tools unavailable. Check your connection.</p>
   <button onclick={()=>editor=undefined}>Close</button>
  {/await}
 {:else if editor}
  {#await import('./NetworkPanel.svelte')}
   <p role="status">Opening preview…</p>
  {:then component}
   <component.default {doc} base={s} route={editor==='route'} apply={update} close={()=>editor=undefined}/>
  {:catch}
   <p role="alert">Preview unavailable. Check the connection and try again.</p>
   <button onclick={()=>editor=undefined}>Close</button>
  {/await}
 {:else}
 <div class={['row',{editing}]}>
  <strong>{editing?'Place blower':'Site drawing'}</strong>
  {#if !editing}
  {#each ['Plan','3D','Place in camera'] as label}
   <button aria-label={label} aria-pressed={view===label} onclick={()=>view=label}>
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d={viewIcons[label]}/></svg>{label==='Place in camera'?'Camera':label}
   </button>
  {/each}
  <button onclick={()=>{draft=undefined;editor='pdf'}}>PDF plan</button>
  {#if floor&&view==='Plan'}
   <button onclick={()=>hidden=!hidden}>{hidden?'Show plan':'Hide plan'}</button>
  {/if}
  {#if original.parts.length}
   <button onclick={()=>{draft=undefined;editor='branch'}}>Branch / size</button>
   <button onclick={()=>{draft=undefined;editor='air'}}>Hoods &amp; air</button>
   <button class="blower" onclick={()=>{draft=undefined;editing=true}}>{original.fan?'Edit blower':'Place blower'}</button>
  {/if}
  {/if}
 </div>
 {#if editing}
  <BlowerPanel {doc} base={original} apply={c=>{update(c);view='3D';panel=original.equipment?'Hood':'Elbow'}} close={()=>editing=false}/>
 {:else if view==='Place in camera'}
  <CameraPlacement appLink="/?app=kerfmesh.duct&site=start" camera={studio.camera} tracked={studio.tracker?tracked:undefined}
   model={()=>geometry} fields={[]} value={id=>Number(doc.values[id])} edit={(id,n)=>set({[id]:n})}>
   {@render tools()}
  </CameraPlacement>
 {:else}
  {#if floor&&view==='Plan'}
   <p>PDF page {floor.page} · {hidden?'Hidden':'Trace in Plan view'} · Session only. Adjust room size under Room.</p>
  {/if}
  {@render tools()}
 {/if}
 {#if showExample&&view!=='Place in camera'}
  <div class="row sample">
   <button onclick={example}>Try shop example</button>
   <p>Load a 6 × 4 m room with a column, hood and grill. Undo restores your settings.</p>
  </div>
 {/if}
 {#if !editing&&original.parts.length&&view!=='Place in camera'}
  <button onclick={()=>{draft=undefined;editor='fabrication'}}>Fabrication &amp; cutting</button>
  <Quote {studio} v={original.v} site={original} {set}/>
  {#key doc}<ShareDesign build={async()=> (await import('./share')).ductSnapshot(doc)}/>{/key}
 {/if}
 {#if !editing&&original.fan}
  <p>{original.v.blower} · {original.fan.cut.surface} · {+original.fan.outdoor.toFixed(3)} m beyond exit · inlet at {original.fan.port[1]} m</p>
  {#if original.order}
   <p>{original.v.fanChoice==='Compare'?'Select blower':original.v.fanChoice} · {original.order.count} outdoor supports · ₹{original.order.extra.toFixed(2)} added</p>
  {/if}
 {/if}
 {#if original.network}
  <p>{original.branches.length} {original.branches.length===1?'branch':'branches'} · End {original.tip.label}. Check junction and transition prices in Quote this drawing → Private costs.</p>
 {/if}
 {#if s.supports.length}
  <details>
   <summary>Mounting schedule · {s.supports.length} pairs of rods</summary>
   <p>Candidate positions from the left and back walls. Rod lengths include the duct height. Check fittings, brackets, fixings and load capacity on site.</p>
   {#each s.supports as h}
    <p>{h.id} · X {h.x.toFixed(3)} m · Z {h.z.toFixed(3)} m · {Math.round(h.dropM*1000+h.sectionHeight)} mm · {h.blockers.length?'Blocked':'Check attachment'}</p>
   {/each}
  </details>
 {/if}
 <footer>
  <b>Save the whole drawing</b>
  <p>Use Save for a .kmduct file. Reopen it from Apps → Open project, then choose Place in camera to match the same room. The video is never saved.</p>
  <p>Preliminary centreline estimate with standard elbow and support rates. Check actual bend deductions, hangers, clearances and grill ventilation before fabrication.</p>
 </footer>
 {/if}
</section>
<style>
 section{background:white;border-radius:12px;padding:14px;min-width:0;display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
 .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
 .row:not(.sample) button{display:flex;align-items:center;justify-content:center;gap:5px;font:600 13px system-ui}
 svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linejoin:round}
 .sample{align-items:center;background:#f0f5f4;border-radius:10px;padding:10px}
 .sample button{font-weight:600;border-color:#b0c9c7}.sample p{flex:1 1 190px}
 summary{cursor:pointer;font-weight:600;padding:8px 0}
 strong{margin-right:auto;font-size:16px}
 button{background:white;color:#161b1d;font:inherit;cursor:pointer;min-height:42px;border:1px solid #c5c9cc;border-radius:8px;padding:7px 11px}
 button[aria-pressed=true]{background:#182123;color:#fff}
 .row button.blower{background:#e4f5f0;border-color:#88b8ae;color:#104e48}
 p{margin:3px 0;color:#535d60;font:13px/1.5 system-ui}
 footer{background:#f2f5f4;color:#30363c;font:13px/1.5 system-ui;border:0;padding:12px;border-radius:9px}
 @media(max-width:520px){.row:not(.editing) strong{display:none}button{flex:auto}section{padding:8px;gap:8px}button{padding:6px;min-height:44px}}
</style>
