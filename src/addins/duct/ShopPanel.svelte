<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {onDestroy} from 'svelte'
 import {requestSave,type Studio} from '../../sdk/studio'
 import {sheetDXF,sheetSVG} from '../../sdk/drawing-output'
 import type {V} from './model'
 import type {Site} from './site-plan'
 import {profileFields} from './section'
 import {shopSections} from './fabrication-fields'
 import {fabricate} from './fabrication'
 import {shopDrawing} from './fabrication-drawing'
 import {cuttingPlan,cuttingCSV,cuttingSVG} from './cutting'
 import BlankPreview from './BlankPreview.svelte'
 import CutLayout from './CutLayout.svelte'
 let {v,site,studio,close}:{v:V;site?:Site;studio:Studio;close:()=>void}=$props()
 let cutting=$state(false),issue=$state('')
 let active=true
 onDestroy(()=>{active=false})
 const bends=shopSections[0].fields,stock=shopSections[1].fields
 const seam=profileFields.fields.find(f=>f.id==='seam')!
 const duct=$derived(!!site||v.task==='By length')
 const setup=$derived(duct&&v.profile!=='Round pipe'?[seam,...bends]:bends)
 function prepare(values:V,base?:Site):ReturnType<typeof fabricate>&{problem?:string}{
  try{return fabricate(values,base)}
  catch(e){return {problem:(e as Error).message,parts:[],notes:[]}}
 }
 const job=$derived(prepare(v,site))
 const layout=$derived.by(()=>{
  if(!cutting||!job.parts.length)return
  try{return {plan:cuttingPlan(v,job.parts)}}
  catch(e){return {problem:(e as Error).message}}
 })
 function change(id:string,input:HTMLInputElement|HTMLSelectElement){
  const value=input instanceof HTMLInputElement?input.valueAsNumber:input.value
  issue=''
  try{
   if(!input.reportValidity())throw Error(input.validationMessage)
   if(!studio.inputs)throw Error('Open the project to change settings.')
   studio.inputs.apply(studio.inputs.propose({[id]:value}))
  }catch(e){
   input.value=String(v[id as keyof V])
   issue=(e as Error).message
  }
 }
 function output(ext:'svg'|'dxf'|'csv'){
  const base=job,plan=layout?.plan
  if(cutting&&!plan)return
  requestSave(studio,()=>{
   if(!active||studio.signal.aborted||base!==job||plan!==layout?.plan)return
   try{
    const content=plan?(ext==='csv'?cuttingCSV(plan):cuttingSVG(plan)):
     (ext==='svg'?sheetSVG:sheetDXF)(shopDrawing(base.parts))
    const type={svg:'image/svg+xml',csv:'text/csv',dxf:'application/dxf'}[ext]
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([content],{type}))
    a.download=(plan?'Cut-layout':'Shop-drawings')+'.'+ext
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
   }catch(e){issue=(e as Error).message}
  })
 }
</script>
<section aria-label="Fabrication and cutting">
 <div class="title"><b>Fabrication · {job.parts.length} blanks</b><button onclick={close}>Close</button></div>
 <div>
  <button aria-pressed={!cutting} onclick={()=>cutting=false}>Drawings</button>
  <button aria-pressed={cutting} onclick={()=>cutting=true}>Cut sheets</button>
 </div>
 {#each (cutting?[stock,setup]:[setup]) as fields (fields===stock)}
  <details>
   <summary>{fields===stock?'Sheet settings':'Bends & seams'}</summary>
   <div>
    {#each fields as f (f.id)}
     <div class="numeric">{f.label}
      {#if f.choices}
       <select aria-label={f.label} value={v[f.id as keyof V]} onchange={e=>change(f.id,e.currentTarget)}>
        {#each f.choices as choice}<option>{choice}</option>{/each}
       </select>
      {:else}
       <Quantity name={f.label} unit={f.unit}>
        <input aria-label={f.label+(f.unit?' ('+f.unit+')':'')} type="number" inputmode="decimal" required min={f.min} max={f.max} step="any"
        value={Number(v[f.id as keyof V])} onchange={e=>change(f.id,e.currentTarget)}/>
       </Quantity>
      {/if}
     </div>
    {/each}
   </div>
   {#if fields===stock}
    <p>Locked keeps every blank upright. Free allows a quarter turn. Trim applies to all four sides.</p>
   {:else}
    <p>Use outside dimensions. Up folds inwards. Set the flange leg to zero for plain faces. Seam changes also update duct costs.</p>
   {/if}
  </details>
 {/each}
 {#if issue}<p role="alert">{issue}</p>{/if}
 {#if job.problem}<p role="alert">{job.problem}</p>{/if}
 {#if job.parts.length}
  {#if cutting}
   {#if layout?.plan}
    <CutLayout plan={layout.plan}/>
    <div>
     <button onclick={()=>output('svg')}>Cut SVG</button>
     <button onclick={()=>output('csv')}>Cut CSV</button>
    </div>
   {:else}<p role="alert">{layout?.problem} Check Sheet settings.</p>{/if}
  {:else}
   <BlankPreview parts={job.parts}/>
   <div>
    <button onclick={()=>output('svg')}>All drawings SVG</button>
    <button onclick={()=>output('dxf')}>All drawings DXF</button>
   </div>
  {/if}
 {:else if !job.problem}<p>Choose a sheet profile or add a hood to prepare blanks.</p>{/if}
 {#each job.notes as note}<p>{note}</p>{/each}
</section>
<style>
 section{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0;overflow-wrap:anywhere;font:14px/1.45 system-ui;color:#172426}
 b{font-size:16px}div{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
 .title{justify-content:space-between}div:not(.title) button{flex:auto}
 button,input,select{box-sizing:border-box;font:600 14px system-ui;border:1px solid #bdc9ca;color:#172426;background:#fff;min-height:44px;border-radius:8px;padding:7px 10px}
 .numeric{flex:1 1 122px;min-width:0;font-size:13px}.numeric input,.numeric select{font:16px system-ui;height:44px;min-height:44px;display:block;width:100%;margin-top:3px}
 button,summary{cursor:pointer}button[aria-pressed=true]{color:white;background:#182123;border-color:#182123}
 summary{box-sizing:border-box;font-weight:600;min-height:44px;padding:12px 8px;background:#f2f6f5;border-radius:8px}
 details div{margin:8px 0}p{margin:0;color:#455457;font-size:13px}p[role=alert]{color:#96380c;font-size:14px}
</style>
