<script lang="ts">
 import SitePlan from './SitePlan.svelte'
 import {available,selectTurn,turns} from './pipe-edit'
 import PipeSize from './PipeSize.svelte'
 import SizeInput from './SizeInput.svelte'
 import {directions,limit,vertical} from './site-fields'
 import {spec} from './model'
 import {extend,place,type Site} from './site-plan'
 import type {StudyDoc} from '../../sdk/studies'
 import type {Changes} from '../../sdk/studio'
 const tools=[
  ['Pipe','M5 4H18A4 8 0 1 1 18 20H5A4 8 0 1 1 5 4M18 4A4 8 0 1 0 18 20'],
  ['Elbow','M3 21V13Q3 3 13 3H21V10H13Q10 10 10 13V21ZM3 16H10M16 3V10'],
  ['Column','M5 6L12 2L19 6V18L12 22L5 18ZM5 6L12 10L19 6M12 10V22'],
  ['Hood','M9 3H15V9L22 17V21H2V17L9 9ZM9 9H15M2 17H22'],
  ['Room','M10 21H3V3H21V21H17M3 11H10V3M10 21V15Q16 15 17 21']
 ]
 let {doc,s,set,plan,panel=$bindable()}:{panel:string;plan:boolean;doc:StudyDoc;s:Site;set:(changes:Changes)=>void}=$props()
 const v=$derived(s.v)
 const all=spec.sections.flatMap(g=>g.fields)
 let problem=$state('')
 function apply(changes:Changes){
  try{problem='';set(changes)}catch(e){problem=(e as Error).message}
 }
 function commit(changes:()=>Changes){
  try{apply(place(doc,changes()))}catch(e){problem=(e as Error).message}
 }
 function edit(id:string,input:HTMLInputElement){
  if(input.reportValidity())apply({[id]:input.valueAsNumber})
  queueMicrotask(()=>input.value=String(doc.values[id]))
 }
 const placed=$derived(v.legCount)
 const ready=$derived(v.station==='Run')
 const last=$derived(s.prior)
 const choices=$derived(turns(s))
 const selected=$derived(placed?choices.some(c=>c.way===v.nextWay):directions.includes(v.nextWay))
 const clearance=$derived(Math.ceil(Math.max(350,s.p.height*1.5)))
 const rise=$derived(vertical(v.nextWay))
 function choose(name:string){problem='';panel=name}
 function join(bypass=false){
  commit(()=>extend(s,bypass))
  if(!problem)panel='Elbow'
 }
 function removeLast(){
  apply({legCount:placed-1,nextWay:placed>1?doc.values['way'+(placed-1)]:last})
 }
</script>
{#snippet sizes(ids:string[])}
 <div class="sizes">
  {#each ids as id (id)}
   {const f=$derived(all.find(f=>f.id===id)!)}
   {#if spec.visible!(id,doc.values)}
    <label>{f.label} ({f.unit})
     <input type="number" inputmode="decimal" value={Number(doc.values[id])} min={f.min} max={f.max} step="any" required
      onchange={e=>edit(id,e.currentTarget)}/>
    </label>
   {/if}
  {/each}
 </div>
{/snippet}
<div class="tools">
 <div class="tabs" role="group" aria-label="Drawing tools">
  {#each tools as [name,path]}
   <button aria-pressed={panel===name} onclick={()=>choose(name)}>
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d={path}/></svg>{name}
   </button>
  {/each}
 </div>
 {#if plan||panel==='Column'}
  <SitePlan {s} placing={panel==='Column'} {apply} select={()=>choose('Column')}/>
 {/if}
 {#if problem||s.issues.length}<div role="alert">{problem||s.issues[0]}</div>{/if}
 {#if panel==='Column'}
  <div class="bar">
   <b>{v.column==='On'?'Column centre':'Column size & position'}</b>
   <button onclick={()=>apply({column:v.column==='On'?'Off':'On'})}>{v.column==='On'?'Remove column':'Add column'}</button>
  </div>
  {@render sizes(['columnX','columnZ','columnW','columnD'])}
  <small>Set the next length past the column and choose Route around obstacle in Elbow.</small>
 {:else if panel==='Room'}
  {@render sizes(['width','depth','height','startX','wallGap','ceilingGap','spacing','gap'])}
  <small>Wall gap locates the first pipe. Check attachment and load capacity on site.</small>
 {:else if panel==='Hood'}
  <b>Top outlet · {v.hoodLength} × {v.hoodDepth} mm hood</b>
  {#if !placed}<small>Place a pipe first.</small>
  {:else if last==='Up'}<small>Add a horizontal elbow before connecting down to the hood.</small>
  {:else if ready}
   <button class="primary" onclick={()=>commit(()=>({station:'Hood'}))}>{last==='Down'?'Connect hood to drop':'Elbow down + connect hood'}</button>
  {:else}
   <div>Outlet height {s.equipment!.top.toFixed(3)} m · {s.equipment!.hood.gross.toFixed(3)} m² gross</div>
   <div class="bar">
    {#if v.station==='Hood'}
     <button class="primary" onclick={()=>commit(()=>({station:'Grill'}))}>Add grill table</button>
    {:else}
     <button onclick={()=>apply({station:'Hood'})}>Remove table</button>
    {/if}
    <button onclick={()=>apply({station:'Run'})}>{v.station==='Grill'?'Remove hood and table':'Remove hood'}</button>
   </div>
  {/if}
  {@render sizes(['hoodLength','hoodDepth','hoodRise','rimLevel'])}
  <details><summary>Grill table dimensions</summary>
   {@render sizes(['benchWidth','benchDepth','benchHeight'])}
   <small>The table is excluded from pricing.</small>
  </details>
 {:else}
  {#if panel==='Pipe'}<PipeSize values={doc.values} set={apply}/>{/if}
  {#if ready}
   {#if placed&&panel==='Elbow'}
    <div class="bar"><b>Choose a joint</b><small>S{placed} · {s.end[1].toFixed(3)} m high</small></div>
    <div class="joints" role="group" aria-label="Choose a joint">
     {#each choices as choice}
      <button aria-pressed={v.nextWay===choice.way} onclick={()=>apply(selectTurn(s,choice.way))}>
       <svg aria-hidden="true" viewBox="0 0 24 24"><path d={choice.path}/></svg>
       {choice.name}
       <span>Toward {choice.way.toLowerCase()}</span>
      </button>
     {/each}
     <button onclick={()=>choose('Hood')}><svg aria-hidden="true" viewBox="0 0 24 24"><path d={tools[3][1]}/></svg>Hood<span>Connect</span></button>
    </div>
   {:else if !placed}
    <label>First direction
     <select value={v.nextWay} onchange={e=>apply({nextWay:e.currentTarget.value})}>
      {#each directions as way}<option>{way}</option>{/each}
     </select>
    </label>
    {#if panel==='Elbow'}<small>Place the first pipe to attach an elbow.</small>{/if}
   {:else}
    <button onclick={()=>choose('Elbow')}>Choose a joint · {v.nextWay}</button>
   {/if}
   {#if v.nextWay==='Up'&&!vertical(last)&&available(s,'Up')<s.p.height/1000}
    <small>There is too little space for a second elbow above this pipe. Lower the run to continue horizontally.</small>
    <button onclick={()=>commit(()=>({ceilingGap:v.ceilingGap+clearance,nextLength:clearance/1000}))}>Lower run by {clearance} mm and set rise</button>
   {/if}
   {#if rise}
    <small>{v.nextWay} · {available(s,v.nextWay)} m available. {v.nextWay==='Up'?'Increase ceiling gap in Room for more height.':'Check the hood outlet height before connecting.'}</small>
   {/if}
   <div class="bar">
    <SizeInput id="nextLength" label={placed?'Next pipe length':'First pipe length'} values={doc.values} set={apply} delta={.1}/>
    <button class="primary" disabled={placed>=limit||!selected} onclick={()=>join()}>
     {placed?last===v.nextWay?'Join straight pipe':'Add elbow + pipe':'Place first pipe'}
    </button>
   </div>
   <div class="bar">
    {#if s.objects.length&&!rise}<button onclick={()=>join(true)}>Route around obstacle</button>{/if}
    {#if placed}<button onclick={removeLast}>Remove last pipe</button>{/if}
   </div>
  {:else}
   <b>Connected to hood · {s.equipment!.drop.toFixed(3)} m additional drop</b>
   <button onclick={()=>{apply({station:'Run'});panel='Elbow'}}>Detach {v.station==='Grill'?'hood and table':'hood'} to extend pipe</button>
   <small>Reconnect from Hood at the new endpoint.</small>
  {/if}
  {#if placed}
   <details>
    <summary>Resize an existing pipe · {placed} placed</summary>
    {#each s.parts as part,i}
     <SizeInput id={'span'+(i+1)} label={part.id+' · '+doc.values['way'+(i+1)]} values={doc.values} set={apply} delta={.1}/>
    {/each}
   </details>
  {/if}
 {/if}
 <small>Endpoint · {s.end[0].toFixed(3)} m left offset · {s.end[2].toFixed(3)} m from back · {s.end[1].toFixed(3)} m high</small>
</div>
<style>
 .joints{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
 .tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
 .tabs button,.joints button{display:flex;flex-direction:column;gap:3px;align-items:center;justify-content:center;min-height:72px;padding:6px 2px;font:600 13px system-ui}
 .tabs button{font-size:12px;min-height:58px}
 .tabs button[aria-pressed=true],.joints button[aria-pressed=true]{background:#162123;color:white;border-color:#162123}
 .joints span{font:11px system-ui;opacity:.88}
 .tabs svg,.joints svg{width:24px;height:24px;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;fill:none}
 .bar .primary{min-height:44px;flex:1 1 145px}
 .tools{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;color:#1c2023;line-height:1.45}
 .bar,.sizes{display:flex;align-items:end;flex-wrap:wrap;gap:7px}
 .bar b{margin-right:auto}.sizes,label{flex:1 1 108px;min-width:0}
 label{font:12px/1.5 system-ui}
 button,input,select{display:block;color:#181b1d;background:#fff;font:inherit;border:1px solid #c5c9cc;border-radius:8px;min-height:42px;padding:7px 10px;box-sizing:border-box}
 select,input{width:100%;min-width:0;font-size:16px}
 button{cursor:pointer;font-weight:550}.primary{background:#182123;color:#fff;border-color:#182123}
 button:disabled{opacity:.42;cursor:default}
 details{border-top:1px solid #dce0e1}summary{font-weight:550;padding:10px 0 3px;cursor:pointer}
 .sizes+small{margin-top:8px}
 small{display:block;color:#545f63;font:12px/1.5 system-ui}
 [role=alert]{padding:9px;background:#fff1da;border-radius:6px;color:#783d0d}
</style>
