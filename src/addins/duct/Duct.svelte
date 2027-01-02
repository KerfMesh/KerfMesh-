<script lang="ts">
 import ShareDesign from '../../sdk/ui/ShareDesign.svelte'
 import {onDestroy,untrack} from 'svelte'
 import type {PlanLayer} from './plan-calibration'
 import ShopLoader from './ShopLoader.svelte'
 import Quote from './Quote.svelte'
 import {planGesture} from './plan-gesture'
 import Icon from '../../sdk/ui/Glyph.svelte'
 import Guide from './WorkflowGuide.svelte'
 import type {Tool} from './workflow'
 import PipeSize from './PipeSize.svelte'
 import {patternFile} from './patterns'
 import {requestSave,type Studio} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import Takeoff from './Takeoff.svelte'
 import References from './References.svelte'
 import Study from '../../sdk/ui/Study.svelte'
 import {scheduleCSV} from './hangers'
 import HoodSketch from './HoodSketch.svelte'
 import Job from './Job.svelte'
 import Transition from './Transition.svelte'
 import Straight from './Straight.svelte'
 import {spec,type run,type straight,type V} from './model'
 let floor=$state.raw<PlanLayer>()
 let shop=$state(false)
 function replaceFloor(next?:PlanLayer){
  if(floor)URL.revokeObjectURL(floor.url)
  floor=next
 }
 onDestroy(()=>replaceFloor())
 let ticket=$state.raw<{panel:Tool;done:()=>void}>()
 let {studio,data,initialSection,offerGuide,basis,local=""}:{basis?:{flow:number;detail:string};local?:string;offerGuide:boolean;studio:Studio;data:StudyDoc;initialSection?:string}=$props()
 let desk=$state(new URLSearchParams(location.search).get('revisions')==='1')
 let loaded=$state(untrack(()=>desk))
 let end=$state('Inspect'),view=$state('2D')
 function patterns(v:V,ext:'svg'|'dxf'){
  requestSave(studio,()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([patternFile(v,ext)],{type:ext==='svg'?'image/svg+xml':'application/dxf'}))
   a.download=(v.task==='Transition'?'Transition':'Canopy')+'-nominal.'+ext
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  })
 }
 function exportSchedule(r:ReturnType<typeof run>){
  if(!r.supportsClear)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([scheduleCSV(r.supports)],{type:'text/csv'}))
  a.download='Support-schedule.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
</script>
<Study {studio} {data} {spec} {initialSection}>
 {#snippet help(doc,reveal,shown)}
  <Guide v={doc.values as V} {offerGuide} {shown} jump={(target,exports)=>{
   if(!reveal(target.task,target.group,exports))return false
   ticket=target.panel?{panel:target.panel,done:()=>ticket=undefined}:undefined
   return true
  }}/>
 {/snippet}
 {#snippet sidebar(doc,set,details)}
  {#if doc.values.task==='Duct run'}
   {const r=$derived(details as ReturnType<typeof run>)}
   {const v=$derived(r.v)}
   <Takeoff result={r}/>
   <section>
    <b>Airflow at demand</b>
    <p>Straight {r.loss.straightPa.toFixed(2)} Pa · fittings and terminal {r.loss.fittingsPa.toFixed(2)} Pa</p>
    {#if r.fan}<p>Example fan curve intersects at {(r.fan.flowM3s*3600).toFixed(1)} m³/h and {r.fan.pressurePa.toFixed(1)} Pa.</p>{/if}
    {#if !r.profile.round}
     <p>Clear area {r.profile.areaM2.toFixed(4)} m² · hydraulic diameter {(r.profile.hydraulicM*1000).toFixed(1)} mm. Check elbow coefficients for this profile.</p>
    {:else if r.suggested}<button disabled={v.diameter===r.suggested} onclick={()=>set({diameter:r.suggested!})}>Use speed-based Ø{r.suggested} mm</button>
    {:else}<p>No candidate diameter meets this speed target.</p>{/if}
   </section>
   <References result={r}/>
  {:else if doc.values.task==='By length'}
   <Takeoff result={details as ReturnType<typeof straight>}/>
  {/if}
 {/snippet}
 {#snippet children(doc,set,revision,shown,details)}
  {#if shown}
   {#if basis&&doc.values.task==='Duct run'}
    <p class="basis">From calculator · {basis.detail} · {+basis.flow.toFixed(3)} m³/h. Check the sample route and fan separately.</p>
   {/if}
   <button class="jobs" aria-expanded={desk} onclick={()=>{loaded=true;desk=!desk}}>Quote revisions &amp; offline sync {desk?'−':'+'}</button>
  {/if}
  {#if loaded||local}
   {#await import('./JobDesk.svelte')}
    <p>Opening job…</p>
   {:then module}
    <module.default {studio} {doc} {local} open={desk}/>
   {:catch}
    <p role="alert">Job tools unavailable. Save your file before leaving.</p>
   {/await}
  {/if}
  {const isRun=$derived(doc.values.task==='Duct run'||doc.values.task==='By length')}
  {#if shown&&doc.values.task!=='Site drawing'&&!(doc.values.task==='Estimate'&&doc.values.selection==='No run'&&doc.values.addHood==='No'&&doc.values.addReducer==='No')}
   {#key doc}<ShareDesign build={async()=> (await import('./share')).ductSnapshot(doc)}/>{/key}
  {/if}
  {#if doc.values.task==='Estimate'}
   <Job v={doc.values as V} {set}/>
  {:else if doc.values.task==='Site drawing'}
   {#if shown}
    {#await import('./SiteDrawing.svelte')}<p>Opening site drawing…</p>
    {:then module}<module.default {doc} {studio} {set} {ticket} {floor} {replaceFloor} fresh={offerGuide}/>
    {:catch}<p role="alert">Unable to open drawing tools. Reload and try again.</p>{/await}
   {/if}
  {:else}
  {#if isRun}
   <section class="quick">
    <PipeSize values={doc.values} {set}/>
    <button class="join" onclick={()=>set({task:'Site drawing'})}>{doc.values.legCount?'Continue site drawing':'Join pipes in Site drawing'} →</button>
   </section>
  {/if}
  {#if shown&&doc.values.task==='By length'}<Quote {studio} v={doc.values as V} {set}/>{/if}
  {#if shown&&doc.values.task!=='Duct run'}
   {#if shop}
    <section><ShopLoader {studio} v={doc.values as V} close={()=>shop=false}/></section>
   {:else}
    <button class="fabricate" onclick={()=>shop=true}>Fabrication &amp; cutting</button>
   {/if}
  {/if}
  <section class="preview">
   <div class="views" role="group" aria-label="Visualization">
    <b>{isRun?'Duct':doc.values.task==='Transition'?'Transition':'Canopy'} views</b>
    {#each ['2D','3D preview'] as option}
     <button aria-pressed={view===option} onclick={()=>view=option}><Icon name={option==='2D'?'edit':'mesh'} size={15}/>{option}</button>
    {/each}
    <button aria-pressed={view==='Camera'} onclick={()=>view='Camera'}><Icon name="camera" size={15}/>{isRun?'Preview in camera':'Place in camera'}</button>
    {#if !isRun}
     <button onclick={()=>patterns(doc.values as V,'svg')}>Panel SVG</button>
     <button onclick={()=>patterns(doc.values as V,'dxf')}>Panel DXF</button>
    {/if}
   </div>
   {#if shown&&view==='3D preview'}
    {#await import('./Orbit.svelte')}<p>Loading preview…</p>
    {:then module}<module.default {doc}/>
    {:catch}<p role="alert">Preview unavailable. Reopen to retry.</p>{/await}
   {:else if shown&&view==='Camera'}
    {#await import('./Live.svelte')}<p>Loading camera tools…</p>
    {:then module}
     <module.default {doc} {revision} {studio} {set} {isRun} leave={()=>{if(view==='Camera')view='2D'}}/>
    {:catch}<p role="alert">Camera tools unavailable. Use manual measurements.</p>{/await}
   {/if}
  </section>
  {#if doc.values.task==='Transition'}
   <Transition v={doc.values as V} {set}/>
  {:else if doc.values.task==='Hood sheets'}
   <HoodSketch v={doc.values as V}/>
  {:else if doc.values.task==='By length'}
   <Straight result={details as ReturnType<typeof straight>}/>
  {:else}
  {const r=$derived(details as ReturnType<typeof run>)}
  {const v=$derived(r.v)}
  {const route=$derived(r.route)}
  {const points=$derived(route.points.map(([x,,z])=>x+','+z).join(' '))}
  {const noteSize=$derived(Math.min(Math.max(v.width,v.depth)*.034,Math.min(v.width,v.depth)*.10))}
  <section class="plan">
   <div class="views" role="group" aria-label="View controls"><b>Plan · {v.width} × {v.depth} m</b>
   {#each ['Inspect','Set inlet','Set outlet'] as option}
    <button aria-pressed={end===option} onclick={()=>end=option}>{option}</button>
   {/each}</div>
   <svg viewBox={'-.12 -.12 '+(v.width+.24)+' '+(v.depth+.24)} role="img" aria-label="Duct plan and supports" {@attach (node:SVGSVGElement)=>planGesture(node,(_,svg)=>{
    if(end==='Inspect')return
    const mode=end,base=revision
    return {finish(e,tap){
     if(!tap||mode!==end||base!==revision||!shown)return
     const xy=svg.getScreenCTM()
     if(!xy)return
     const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(xy.inverse())
     const x=Math.round(p.x*20)/20,z=Math.round(p.y*20)/20
     set(mode==='Set inlet'?{fromX:x,fromZ:z}:{toX:x,toZ:z})
    }}
   })}>
    <rect width={v.width} height={v.depth} fill="#f5f5f3" stroke="#323639" stroke-width=".025"/>
    {#each r.obstacles as o}
     <rect x={o.min[0]} y={o.min[2]} width={o.max[0]-o.min[0]} height={o.max[2]-o.min[2]} fill={route.blockers.includes(o.id)?'#da8a68':'#bac0c6'} stroke="#777" stroke-width=".012"><title>{o.id} · {o.min[1]}–{o.max[1]} m</title></rect>
    {/each}
    <polyline {points} fill="none" stroke="#6e8c9833" stroke-width={(r.profile.width+2*v.gap)/1000}/>
    <polyline {points} fill="none" stroke={route.resolved?'#325a63':'#a53f20'} stroke-width={r.profile.width/1000}/>
    {#each r.supports as p}<circle cx={p.x} cy={p.z} r=".043" fill={p.blockers.length?'#fb935c':'white'} stroke="#242a2a" stroke-width=".014"><title>{p.id} · {p.steelN.toFixed(1)} N · {p.blockers.join(', ')||'Candidate'}</title></circle>{/each}
    {#each route.points as p,i}<circle cx={p[0]} cy={p[2]} r=".085" fill="#181b21"/>
     {#if i===0||i===route.points.length-1}<text x={Math.min(v.width-noteSize*1.2,Math.max(noteSize*1.2,p[0]))} y={p[2]+(p[2]<v.depth/2?noteSize*1.6:-noteSize*.85)} text-anchor="middle" font-size={noteSize} font-weight="650" fill="#121519" stroke="white" stroke-width={noteSize*.17} paint-order="stroke">{i?'OUT':'IN'}</text>{/if}
    {/each}
   </svg>
   <div class="spans" aria-label="Segment lengths">
    {#each r.segments as part}<span><strong>{part.id}</strong> {+part.lengthM.toFixed(3)} m</span>{/each}
    <span>{r.profile.label}</span>
   </div>
   <p>{route.resolved?'Clear candidate':'Unresolved'} · {v.level} m centre height · dots mark {r.supports.length} support positions · shaded clearance band. Tap to place on a 50 mm grid or use Route coordinates.</p>
  </section>
  <section class="supports">
   <b>Ceiling supports · {r.supportsClear?'Candidate':'Unresolved'}</b>
   <p>{r.supports.length} drops · {r.steelN.toFixed(1)} N straight material weight. Each drop takes an equal length of its section. Check fittings, hanger sizes and ceiling capacity separately.</p>
   <button disabled={!r.supportsClear} onclick={()=>exportSchedule(r)}>Export support schedule</button>
   <details open={!r.supportsClear}><summary>Support schedule · nominal ceiling drops</summary>
    {#each r.supports as p}<p>{p.id} · X {p.x.toFixed(3)} m · Z {p.z.toFixed(3)} m · drop {p.dropM.toFixed(3)} m · {p.tributaryM.toFixed(3)} m of run · {p.steelN.toFixed(1)} N
     {#if p.blockers.length}<strong>Blocked by {p.blockers.join(', ')}</strong>{/if}</p>{/each}
   </details>
   <p>{r.assumptions} Elbow prices exclude straight blanks. Verify bends, attachment points, load limits and all field dimensions separately.</p>
  </section>
  {/if}
  {/if}
 {/snippet}
</Study>
<style>
 .basis{margin:0;padding:10px 12px;background:#e6f3ed;color:#144d42;font:13px/1.45 system-ui;border-radius:10px}
 .jobs{min-height:44px;font:600 14px system-ui;background:#edf5f4;color:#16483f}
 .fabricate{min-height:44px;font-weight:600}
 .quick{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding:12px 14px}
 .quick .join{font-weight:600;border-color:#a7b7b9;min-height:44px;background:#f1f6f5}

 .preview{padding:10px 16px}section{display:block;min-width:0;padding:16px;background:white;border-radius:12px}.views{display:flex;gap:6px;align-items:center;flex-wrap:wrap}b{margin-right:auto}p{color:#515862;line-height:1.5}svg{width:100%;height:clamp(240px,43vh,520px);margin:12px 0}button,summary{cursor:pointer;padding:9px;font:inherit}button{border:1px solid #ccc;border-radius:7px;background:white;color:#222}button:hover:enabled{border-color:currentColor;background:#f4f5f6}button[aria-pressed=true],button[aria-pressed=true]:hover{background:#202427;color:white}details{margin-top:10px}
 .spans{display:flex;flex-wrap:wrap;gap:6px;font-variant-numeric:tabular-nums}
 .spans strong{font:600 13px system-ui}.spans span{white-space:nowrap;background:#edf3f3;color:#213f42;padding:6px 9px;border-radius:5px;font-size:13px}
 @media(max-width:800px){
  .supports{order:1}
  .preview,.plan{padding:8px 10px}.views{gap:5px}.preview b{display:none}
  .views button{font-size:13px;padding:6px 7px;min-height:44px;flex:auto}
  .plan svg{height:auto;min-height:175px;max-height:45vh;margin:6px 0}
  .plan p{font-size:13px;margin:6px 0}
 }
 @media(max-width:475px){.plan b{width:100%;padding:4px}}
 .views button{display:inline-flex;align-items:center;justify-content:center;gap:5px}
 @media(max-width:440px){.views button{padding-inline:5px;font-size:12px}}
 @media(max-width:359px){.views button :global(svg){display:none}}
</style>
