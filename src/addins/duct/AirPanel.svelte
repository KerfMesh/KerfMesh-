<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {untrack} from 'svelte'
 import {requestSave,type Studio,type Changes} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import type {Site} from './site-plan'
 import {displayFlow,toMetric} from './air-fields'
 import {airInputs,reviewAir,reviewSizes,pressureCSV} from './air-review'
 import {siteMesh} from './site-mesh'
 import SitePlan from './SitePlan.svelte'
 import Orbit from './Orbit.svelte'
 import LossReview from './LossReview.svelte'

 let {doc,base,studio,apply,close,demo}:{demo:boolean;doc:StudyDoc;base:Site;studio:Studio;apply:(c:Changes)=>void;close:()=>void}=$props()
 const source=untrack(()=>doc),original=untrack(()=>base)
 const ends=['Main',...original.branches.map(b=>b.id)]
 let edits=$state.raw<Changes>({}),tab=$state(untrack(()=>demo?'Balance':'Outlets')),view=$state('Plan'),message=$state('')
 const v=$derived<Changes>({...source.values,...edits})
 const unit=$derived(String(v.airUnit))
 const review=$derived(reviewAir(source,edits))
 const sizing=$derived.by(()=>tab==='Auto size'&&review.site?reviewSizes(source,edits,review.site,review.analysis):undefined)
 const hasTransition=original.parts.some(l=>l.taperM)
 const newTransition=$derived.by(()=>!hasTransition&&(sizing?.plan?.parts.some(l=>l.taperM)||Object.hasOwn(edits,'transitionK')))
 const plan=$derived(sizing?.plan??review.site)
 const problem=$derived.by(()=>doc!==source?'Drawing changed. Close and reopen Hoods & air.':message||review.problem||sizing?.problem)
 const count=$derived(plan?.panels?.count??0)
 const dirty=$derived(Object.keys(edits).some(id=>edits[id]!==source.values[id]))
 const canSave=$derived(!problem&&(dirty||sizing?.changed))
 const flowText=(q:number)=>+displayFlow(q,unit).toFixed(3)+' '+unit
 function change(id:string,value:number|string){
  const next={...edits,[id]:value}
  // Changing duty invalidates a new, uncommitted blower recommendation.
  if(id!=='fanChoice'&&id!=='airUnit'&&next.fanChoice!=='Compare')delete next.fanChoice
  edits=next
  message=''
 }
 function attached(id:string){return id==='Main'?v.station!=='Run':v['hoodOn'+id.slice(1)]==='On'}
 function toggle(id:string){
  if(id==='Main')change('station',attached(id)?'Run':'Hood')
  else change('hoodOn'+id.slice(1),attached(id)?'Off':'On')
 }
 function value(id:string,flow:boolean,empty?:number){
  const n=Number(v[id])
  if(!Number.isFinite(n)||n===empty)return ''
  return flow?+displayFlow(n,unit).toFixed(6):n
 }
 function edit(id:string,el:HTMLInputElement,flow:boolean,empty?:number){
  if(el.value===''&&!el.validity.badInput&&empty!==undefined){change(id,empty);return}
  const n=el.valueAsNumber
  change(id,flow?toMetric(n,unit):n)
 }
 function accept(){
  if(!canSave)return
  try{apply(sizing?.proposed??edits);close()}catch(e){message=(e as Error).message}
 }
 function download(kind:string,report:()=>string){
  const current=review
  if(problem||!current.site||!current.analysis.critical||dirty)return
  requestSave(studio,()=>{
   if(studio.signal.aborted||current!==review||source!==doc)return
   const csv=report()
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}))
   a.download='Duct-'+kind+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  })
 }
</script>
{#snippet number(id:string,label:string,flow=false,empty?:number,hint='')}
 {const f=$derived(airInputs.get(id)!)}
 <div class="numeric">{label}
  <Quantity name={label} unit={flow?unit:f.unit} value={value(id,flow,empty)} commit={node=>edit(id,node,flow,empty)}>
   <input type="text" role="spinbutton" inputmode="decimal" step="any" aria-label={label}
   min={flow?displayFlow(f.min!,unit):Math.max(0,f.min!)} max={flow?displayFlow(f.max!,unit):f.max}
    placeholder={hint}/>
  </Quantity>
 </div>
{/snippet}
<div class="air" role="region" aria-label="Hoods and airflow">
 <div class="bar">
  <strong>Hoods &amp; air</strong>
  <div class="group" role="group" aria-label="Airflow units">
   {#each ['m³/h','CFM'] as u}
    <button aria-pressed={unit===u} onclick={()=>change('airUnit',u)}>{u}</button>
   {/each}
  </div>
 </div>
 <div class="tabs" role="group" aria-label="Airflow tools">
  {#each ['Outlets','Auto size','Losses','Balance','Velocity','Fan curves'] as name}
   <button aria-pressed={tab===name} onclick={()=>tab=name}>{name}</button>
  {/each}
 </div>
 {#if review.site}
  <div class="summary">
   <span>{count} {count===1?'hood':'hoods'} · {ends.length} {ends.length===1?'outlet':'outlets'}</span>
   <b>{review.analysis.totalFlow?flowText(review.analysis.totalFlow):'Flow needed'}</b>
  </div>
 {/if}
 {#if tab==='Outlets'}
  <p>Enter the design flow at each outlet. Tap Hood to connect a drop. Check sample values against your job.</p>
  {#each ends as id (id)}
   {const main=$derived(id==='Main')}
   {const i=$derived(id.slice(1))}
   <div class="outlet">
    {@render number(main?'flow':'air'+i,id+' flow',true,main?undefined:0,'Enter flow')}
    <button aria-label={id+' hood'} aria-pressed={attached(id)} disabled={main&&v.station==='Grill'} onclick={()=>toggle(id)}>
     {attached(id)?'✓ Hood':'+ Hood'}
    </button>
   </div>
   {#if attached(id)}
    <details>
     <summary>{id} hood dimensions</summary>
     <div class="pair">
      {@render number(main?'hoodLength':'hoodLen'+i,id+' length',false,main?undefined:0,String(v.hoodLength))}
      {@render number(main?'hoodDepth':'hoodDep'+i,id+' depth',false,main?undefined:0,String(v.hoodDepth))}
      {@render number(main?'rimLevel':'hoodRim'+i,id+' rim level',false,main?undefined:0,String(v.rimLevel))}
      {#if main}{@render number('hoodRise','Shared rise')}{/if}
     </div>
     {#if !main}<p>Blank dimensions follow the main hood. All hoods share the rise and sheet settings.</p>
     {:else if v.station==='Grill'}<p>Remove the grill table in Hood before detaching this hood.</p>{/if}
    </details>
   {/if}
  {/each}
  {#if ends.length===1}<p>Place a T or Y with Branch / size to add another hood.</p>{/if}
 {:else if tab==='Auto size'}
  {@render number('target','Target velocity')}
  <p>Lock sizes to keep them. Riser and short spans may share a size. Inlet gaps adjust to preserve the centreline.</p>
  {#if sizing?.rows.length}
   {#each sizing.rows as r}
    <div class="size">
     <div><b>{r.id}</b> · {r.current}<br/><strong>→ {r.suggested}</strong></div>
     <button aria-pressed={r.locked} aria-label={'Lock '+r.id} onclick={()=>change('lock'+r.id,r.locked?'Off':'On')}>{r.locked?'Locked':'Lock'}</button>
    </div>
   {/each}
   {#if sizing.after?.critical}
    <p role="status">Proposed critical path · {sizing.after.critical} · {sizing.after.paths.find(p=>p.id===sizing.after?.critical)!.totalPa.toFixed(2)} Pa</p>
   {:else if sizing.after?.missing.length}
    <p role="status">Pressure pending · {sizing.after.missing.join(', ')}. Check the fitting inputs.</p>
   {/if}
   {#if !sizing.changed&&!problem}<p>Current sizes already meet the selection.</p>{/if}
  {/if}
  {#if newTransition}
   {@render number('transitionK','Transition K',false,-1,'Unknown')}
   <p>New transition · use the coefficient for the smaller port. Leave blank if unknown.</p>
  {/if}
  <p>{original.p.round?'Uses listed diameters from 100 to 800 mm.':'Uses 25 mm steps up to 1600 mm. Rectangular height stays fixed.'} Review the fit before applying.</p>
 {:else if tab==='Fan curves'}
  {#if review.site&&!problem}
   {#await import('./FanReview.svelte')}
    <p role="status">Opening fan curves…</p>
   {:then panel}
    <panel.default site={review.site} analysis={review.analysis} {unit} choose={name=>change('fanChoice',name)} {download} {dirty}/>
   {:catch}
    <p role="alert">Fan curves unavailable. Check the connection and try again.</p>
   {/await}
  {/if}
 {:else if tab==='Balance'||tab==='Velocity'}
  {#if review.site&&!problem}
   {#await import('./BalanceReview.svelte')}
    <p role="status">Opening airflow review…</p>
   {:then panel}
    <panel.default site={review.site} analysis={review.analysis} {unit} velocity={tab==='Velocity'} {download} {dirty}/>
   {:catch}
    <p role="alert">Airflow review unavailable. Check the connection and try again.</p>
   {/await}
  {/if}
 {:else}
  {#if review.analysis&&!problem}
   <LossReview analysis={review.analysis} {unit}/>
  {/if}
  <details open={!!review.analysis?.missing.length}>
   <summary>Loss coefficients &amp; assumptions</summary>
   <p>Use verified coefficients for this geometry. Example values are illustrative. Blank K means unknown. A zero explicitly omits that loss.</p>
   <div class="pair">
    {#if original.branches.some(b=>b.kind==='T')}{@render number('teeK','T junction K',false,-1,'Unknown')}{/if}
    {#if original.branches.some(b=>b.kind==='Y')}{@render number('wyeK','Y junction K',false,-1,'Unknown')}{/if}
    {#if original.branches.length}{@render number('throughK','Straight-through K',false,-1,'Unknown')}{/if}
    {#if hasTransition||newTransition}{@render number('transitionK','Transition K',false,-1,'Unknown')}{/if}
    {@render number('elbow','Elbow K')}{@render number('terminal','Terminal K')}
    {@render number('rho','Air density')}{@render number('darcy','Darcy factor')}
    {@render number('additionalPa','Other losses')}
   </div>
   <p>Branch K uses outlet speed. Through K uses remaining main flow. Transition K uses the smaller port. One terminal K and other losses apply per path.</p>
  </details>
  {#if review.analysis?.critical&&!problem}
   {#if dirty}<p>Apply changes before exporting the pressure report.</p>
   {:else}<button onclick={()=>download('pressure',()=>pressureCSV(review.site!,review.analysis!))}>Export pressure CSV</button>{/if}
  {/if}
 {/if}
 {#if problem}<p role="alert">{problem}</p>{/if}
 {#if plan&&['Outlets','Auto size'].includes(tab)&&!problem}
  <div class="bar"><b>Preview</b><div class="group">
   {#each ['Plan','3D'] as name}<button aria-pressed={view===name} onclick={()=>view=name}>{name}</button>{/each}
  </div></div>
  {#if view==='Plan'}<SitePlan s={plan} placing={false} apply={()=>{}} select={()=>{}} add={()=>{}}/>
  {:else}<Orbit {doc} geometry={siteMesh(plan)}/>{/if}
 {/if}
 <div class="pair actions">
  <button onclick={close}>{dirty||sizing?.changed?'Cancel':'Close'}</button>
  <button class="apply" disabled={!canSave} onclick={accept}>{sizing?.changed?'Apply sizes':'Apply changes'}</button>
 </div>
</div>
<style>
 .air{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;gap:10px;color:#182123;font:14px/1.45 system-ui;overflow-wrap:anywhere}
 .tabs{display:grid;gap:6px;grid-template-columns:repeat(3,minmax(0,1fr))}
 .group,.pair,.outlet,.size{display:grid;gap:6px;grid-template-columns:repeat(2,minmax(0,1fr));align-items:end}
 .group{grid-auto-flow:column;grid-template-columns:none;grid-auto-columns:minmax(0,1fr);align-items:stretch}
 .outlet,.size{grid-template-columns:minmax(0,1fr) 92px;gap:10px}
 .size{align-items:center;border-bottom:1px solid #e1e6e6;padding-bottom:7px}
 .bar,.summary{display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;gap:6px}
 .bar .group{min-width:134px}.bar strong{font-size:16px}
 .summary,p[role=status]{background:#edf5f3;border-radius:8px;padding:9px;color:#16483f;font-variant-numeric:tabular-nums}
 input,button{display:block;box-sizing:border-box;width:100%;min-width:0;min-height:44px;color:inherit;border:1px solid #bdc9ca;background:white;border-radius:8px;padding:5px 6px;font:600 14px system-ui}
 button{cursor:pointer}button[aria-pressed=true],.apply{background:#182123;color:white;border-color:#182123}
 button:disabled{opacity:.5;cursor:default}
 input{font-size:16px;font-weight:400;height:44px;margin-top:3px;padding:6px 9px}
 .numeric{font:500 13px/1.45 system-ui;min-width:0}
 p{margin:0;color:#455658;font-size:13px}
 p[role=alert]{padding:9px;border-radius:8px;color:#783d0d;background:#fff1da}
 details{border-bottom:1px solid #dce2e3}summary{box-sizing:border-box;cursor:pointer;min-height:44px;font-weight:550;padding:10px 0}
 details .pair,details p{margin-bottom:10px}
 .actions{position:sticky;bottom:0;background:white;padding-block:6px}
</style>
