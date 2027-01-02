<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import type {PlanLayer} from './plan-calibration'
 import {tick,untrack,type Snippet} from 'svelte'
 import type {Tool} from './workflow'
 import {addGuide,type Routes} from './guides'
 import SitePlan from './SitePlan.svelte'
 import {append,destination,jointAngle,oppositeTail,stageTurn,type Draft,type Preview} from './elbow'
 import {available,turns,firstDirections} from './pipe-edit'
 import PipeSize from './PipeSize.svelte'
 import SizeInput from './SizeInput.svelte'
 import {directions,limit,vertical} from './site-fields'
 import Icon from '../../sdk/ui/Glyph.svelte'
 import {spec} from './model'
 import {resizeEdit} from './network'
 import {place,type Site} from './site-plan'
 import type {StudyDoc} from '../../sdk/studies'
 import type {Changes} from '../../sdk/studio'
 const tools=[
  ['Pipe','M5 4H18A4 8 0 1 1 18 20H5A4 8 0 1 1 5 4M18 4A4 8 0 1 0 18 20'],
  ['Elbow','M3 21V13Q3 3 13 3H21V10H13Q10 10 10 13V21ZM3 16H10M16 3V10'],
  ['Column','M5 6L12 2L19 6V18L12 22L5 18ZM5 6L12 10L19 6M12 10V22'],
  ['Hood','M9 3H15V9L22 17V21H2V17L9 9ZM9 9H15M2 17H22'],
  ['Room','M10 21H3V3H21V21H17M3 11H10V3M10 21V15Q16 15 17 21']
 ]
 let {floor,doc,s,set,undo,reroute,ticket,plan,guides,orbit,panel=$bindable(),draft=$bindable(),preview}:{floor?:PlanLayer;reroute:()=>void;ticket?:{panel:Tool;done:()=>void};undo:()=>void;guides?:Routes;orbit?:Snippet<[(way:string)=>void]>;draft?:Draft;preview?:Preview;panel:string;plan:boolean;doc:StudyDoc;s:Site;set:(changes:Changes)=>void}=$props()
 const v=$derived(s.v)
 const all=spec.sections.flatMap(g=>g.fields)
 let problem=$state(''),invalidTap=$state(false)
 function apply(changes:Changes){
  try{problem='';invalidTap=false;set(changes)}catch(e){problem=(e as Error).message}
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
 const flip=$derived(oppositeTail(doc,s))
 const nextValues=$derived({...doc.values,nextLength:v.nextLength})
 function pick(way:string){
  try{problem='';invalidTap=false;draft=stageTurn(doc,s,way)}catch(e){invalidTap=true;problem=(e as Error).message}
 }
 function direct(way:string){
  try{
   apply(addGuide(doc,s,way))
   if(!problem){draft=undefined;panel='Elbow'}
  }catch(e){
   if(!guides?.paths.some(p=>p.way===way&&p.blocked)){problem=(e as Error).message;return}
   // Retain a failed choice for sizing and rerouting without editing the drawing.
   draft={base:doc,changes:{nextWay:way,nextLength:v.nextLength}}
   problem='';invalidTap=false
   if(s.objects.length||s.branches.length)reroute()
  }
 }
 function rollback(){
  draft=undefined;problem='';invalidTap=false
  undo()
 }
 function length(changes:Changes){
  if(draft?.base===doc)draft={base:doc,changes:{...draft.changes,...changes}}
  else apply(changes)
 }
 function lower(){
  commit(()=>({ceilingGap:v.ceilingGap+clearance,nextLength:clearance/1000,nextWay:v.nextWay}))
 }
 const selected=$derived(placed?choices.some(c=>c.way===v.nextWay):directions.includes(v.nextWay))
 const clearance=$derived(Math.ceil(Math.max(350,s.tip.height*1.5)))
 const rise=$derived(vertical(v.nextWay))
 function choose(name:string){
  if(name!=='Elbow'&&name!=='Pipe')draft=undefined
  problem='';invalidTap=false;panel=name
 }
 let bar:HTMLDivElement
 $effect(()=>{
  if(!ticket)return
  untrack(()=>choose(ticket!.panel))
  ticket.done()
  void tick().then(()=>{
   bar?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true})
   bar?.scrollIntoView({block:'start'})
  })
 })
 function join(){
  commit(()=>append(s))
  if(!problem)panel='Elbow'
 }
 function removeLast(){
  apply({...resizeEdit(placed,0,0),['lockS'+placed]:'Off',legCount:placed-1,nextWay:placed>1?doc.values['way'+(placed-1)]:last})
 }
</script>
{#snippet spanEditor()}
    <SizeInput id="nextLength" label={placed?'Next pipe length':'First pipe length'} values={nextValues} set={length} delta={.1}/>
{/snippet}
{#snippet sizes(ids:string[])}
 <div class={['sizes',{hood:ids.includes('rimLevel')}]}>
  {#each ids as id (id)}
   {const f=$derived(all.find(f=>f.id===id)!)}
   {#if spec.visible!(id,doc.values)}
    <div class="numeric">{f.label}
     <Quantity name={f.label} unit={f.unit}>
      <input aria-label={f.label+' ('+f.unit+')'} type="number" inputmode="decimal" value={Number(doc.values[id])} min={f.min} max={f.max} step="any" required
      onchange={e=>edit(id,e.currentTarget)}/>
     </Quantity>
    </div>
   {/if}
  {/each}
 </div>
{/snippet}
<div class="tools">
 <div bind:this={bar} class="tabs" role="group" aria-label="Drawing tools">
  {#each tools as [name,path]}
   <button aria-pressed={panel===name} onclick={()=>choose(name)}>
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d={path}/></svg>{name}
   </button>
  {/each}
 </div>
 {@render orbit?.(direct)}
 {#if plan||panel==='Column'}
  <SitePlan {s} {floor} placing={panel==='Column'} {apply} select={()=>choose('Column')}
   {guides} add={direct} turn={guides?pick:undefined} proposal={preview}/>
 {/if}
 {#if problem||s.issues.length||preview?.problem}
  <div role="alert">{problem||s.issues[0]||preview?.problem}
   {#if !problem&&preview?.problem.includes('leaves the room')} Shorten the pipe or turn away from the wall.{/if}
  </div>
 {/if}
 {#if panel==='Column'}
  <div class="bar">
   <b>{v.column==='On'?'Column centre':'Obstacles'}</b>
   <button onclick={()=>apply({column:v.column==='On'?'Off':'On'})}>{v.column==='On'?'Remove column':'Add column'}</button>
  </div>
  {@render sizes(['columnX','columnZ','columnW','columnD'])}
  <button onclick={()=>apply({siteBeam:v.siteBeam==='On'?'Off':'On'})}>{v.siteBeam==='On'?'Remove beam':'Add beam'}</button>
  {#if v.siteBeam==='On'}{@render sizes(['beamX','beamZ','beamW','beamD','drop'])}{/if}
  <small>Set the next length past the obstacle. In Elbow, use Route around obstacle to preview a path.</small>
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
   <div class="equipment">
    {#if v.station==='Hood'}
     <button class="primary" onclick={()=>commit(()=>({station:'Grill'}))}><Icon name="plus" size={16}/>Add grill table</button>
    {:else}
     <button onclick={()=>apply({station:'Hood'})}><Icon name="clear" size={16}/>Remove table</button>
    {/if}
    <button onclick={()=>apply({station:'Run'})}><Icon name="clear" size={16}/>{v.station==='Grill'?'Remove hood and table':'Remove hood'}</button>
   </div>
  {/if}
  {@render sizes(['hoodLength','hoodDepth','hoodRise','rimLevel'])}
  <details><summary>Grill table dimensions</summary>
   {@render sizes(['benchWidth','benchDepth','benchHeight'])}
   <small>The table is excluded from pricing.</small>
  </details>
 {:else}
  {#if ready}
   {#if panel==='Pipe'}<PipeSize values={doc.values} set={apply} {spanEditor}/>{/if}
   {#if !placed}
    <b class="heading">First direction</b>
    <div class="directions" role="group" aria-label="First direction">
     {#each firstDirections as {way,path}}
      <button aria-pressed={v.nextWay===way} onclick={()=>apply({nextWay:way})}>
       <svg aria-hidden="true" viewBox="0 0 24 24"><path d={path}/></svg>{way}
      </button>
     {/each}
    </div>
    {#if panel==='Elbow'}<small>Place the first pipe to attach an elbow.</small>{/if}
   {:else if placed>=limit}
    <small>24 sections placed. Remove a section to extend this run.</small>
   {:else if preview}
    <div class={['previewLine',{blocked:!!preview.problem}]} role="status">
     <b>{preview.problem?'Blocked':'Preview'} · {destination(v.nextWay)} · {v.nextLength} m</b>
     {#if last!==v.nextWay}<button onclick={()=>pick(last)}>Clear turn</button>{/if}
    </div>
   {:else}
    <div class="hint" role="status">
     <b>S{placed} · {destination(last)}</b>
     <span>{guides?'Tap a path to add':'Select a joint, then Add'}</span>
    </div>
   {/if}
   <div class={['quick',{paired:panel==='Pipe'}]}>
    {#if panel!=='Pipe'}{@render spanEditor()}{/if}
    <button class="primary" disabled={invalidTap||placed>=limit||!selected||!!preview?.problem}
     aria-label={placed?last===v.nextWay?'Add straight pipe':'Add elbow · '+destination(v.nextWay):'Place first pipe'} onclick={()=>join()}>
     <Icon name="plus"/>{panel==='Pipe'?'Add pipe':'Add'}
    </button>
    <button aria-label="Undo last edit" title="Undo last edit" onclick={rollback}>
     <Icon name="undo"/>{panel==='Pipe'?'Undo':''}
    </button>
   </div>
   {#if placed&&placed<limit&&panel==='Elbow'}
    <div class="joints" role="group" aria-label="Choose a joint">
     {#each choices as choice}
      {const now=$derived(!!guides&&!vertical(choice.way))}
      {const blocked=$derived(guides?.paths.some(p=>p.way===choice.way&&p.blocked))}
      {const title=$derived((blocked?'Blocked':now?'Add':'Preview')+' · '+choice.name+' · '+destination(choice.way))}
      <button aria-label={title} {title} class={{blocked}} aria-pressed={preview?choice.way===v.nextWay:undefined}
       onclick={()=>now?direct(choice.way):pick(choice.way)}>
       <svg aria-hidden="true" viewBox="0 0 24 24"><path transform={'rotate('+jointAngle(last,choice.way)+' 12 12)'} d={choice.path}/></svg>
       {choice.name.replace(' 90°','')}
      </button>
     {/each}
    </div>
    {#if flip&&last===v.nextWay}
     <button class="flip" onclick={()=>commit(()=>flip!.changes)}>Flip last elbow → {destination(flip.way)}</button>
    {/if}
   {/if}
   {#if v.nextWay==='Up'&&!vertical(last)&&available(s,'Up')<s.tip.height/1000}
    <small>There is too little space for a second elbow above this pipe. Lower the run to continue horizontally.</small>
    <button onclick={lower}>Lower run by {clearance} mm and set rise</button>
   {/if}
   {#if rise}
    <small>{v.nextWay} · {available(s,v.nextWay)} m available. {v.nextWay==='Up'?'Increase ceiling gap in Room for more height.':'Check the hood outlet height before connecting.'}</small>
   {/if}
   <div class="bar">
    {#if (s.objects.length||s.branches.length||preview?.problem)&&!rise}<button class={{primary:!!preview?.problem}} onclick={reroute}>Route around obstacle</button>{/if}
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
 <small class="endpoint" role="group" aria-label="Endpoint">
  <span>From left <b>{s.end[0].toFixed(3)} m</b></span>
  <span>From back <b>{s.end[2].toFixed(3)} m</b></span>
  <span>Height <b>{s.end[1].toFixed(3)} m</b></span>
 </small>
</div>
<style>
 .endpoint{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:5px 0;font-variant-numeric:tabular-nums;text-align:center}
 .endpoint span+span{border-left:1px solid #e5e7eb}
 .endpoint b{display:block;color:#333c42;font-weight:550}
 .hint{display:flex;justify-content:space-between;align-items:center;gap:5px;flex-wrap:wrap;font:12px/1.45 system-ui;color:#425857}
 .hint b{color:#172625;font-size:13px}
 .quick{display:grid;grid-template-columns:minmax(0,1fr) minmax(68px,25%) 44px;align-items:end;gap:6px}
 .quick button{display:flex;align-items:center;justify-content:center;gap:4px;min-height:44px;padding:0;font:600 14px system-ui}
 .quick.paired{grid-template-columns:2fr 1fr}
 .sizes.hood{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
 .equipment,.directions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
 .equipment{grid-template-columns:1fr 1.4fr;margin:3px 0}
 .heading{font:550 12px/1.55 system-ui}
 .equipment button,.directions button{display:flex;align-items:center;justify-content:center;gap:5px;padding:4px 2px;min-height:44px;font:550 12px/1.3 system-ui}
 .equipment :global(svg){flex:none}
 .directions button{background:#f3f4f6;border-color:transparent;flex-wrap:wrap;gap:3px}
 .directions button[aria-pressed=true]{background:#192225;color:white}
 .directions svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
 .joints button.blocked::after{content:'×';position:absolute;right:3px;top:0;font-size:14px}
 .joints button.blocked{position:relative;color:#94371b;background:#fff3ee;border-color:#eccabc}
 .bar:empty{display:none}
 .previewLine{display:flex;align-items:center;justify-content:space-between;gap:6px;font:13px system-ui;color:#115a50;background:#e4f5f0;border-radius:8px;padding:2px 4px 2px 9px}
 .previewLine.blocked{background:#fff1da;color:#783d0d}
 .previewLine button{font-size:12px}
 .flip{color:#15584e;border-color:#799e98}
 .joints{display:grid;grid-auto-flow:column;grid-template-columns:minmax(56px,1.1fr);grid-auto-columns:minmax(0,1fr);gap:4px}
 .tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
 .tabs button,.joints button{display:flex;flex-direction:column;gap:2px;align-items:center;justify-content:center;min-height:48px;padding:4px 0;font:600 12px system-ui}
 .tabs button[aria-pressed=true],.joints button[aria-pressed=true]{background:#162123;color:white;border-color:#162123}
 .tabs svg,.joints svg{width:21px;height:21px;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;fill:none}
 .tools{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;color:#1c2023;line-height:1.45}
 .bar,.sizes{display:flex;align-items:end;flex-wrap:wrap;gap:7px}
 .bar b{margin-right:auto}.sizes,.numeric{flex:1 1 108px;min-width:0}
 .numeric{font:12px/1.5 system-ui}
 button,input{display:block;color:#181b1d;background:#fff;font:inherit;border:1px solid #c5c9cc;border-radius:8px;min-height:42px;padding:7px 10px;box-sizing:border-box}
 input{width:100%;height:44px;min-width:0;font-size:16px}
 button{cursor:pointer;font-weight:550}.primary{background:#182123;color:#fff;border-color:#182123}
 button:disabled{opacity:.42;cursor:default}
 details{border-top:1px solid #dce0e1}summary{font-weight:550;padding:10px 0 3px;cursor:pointer}
 .sizes+small{margin-top:8px}
 small{display:block;letter-spacing:normal;color:#545f63;font:12px/1.5 system-ui}
 [role=alert]{padding:9px;background:#fff1da;border-radius:6px;color:#783d0d}
</style>
