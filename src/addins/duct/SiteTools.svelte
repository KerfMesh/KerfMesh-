<script lang="ts">
 import {joints} from './pipe-edit'
 import PipeSize from './PipeSize.svelte'
 import SizeInput from './SizeInput.svelte'
 import {directions,limit} from './site-fields'
 import {spec} from './model'
 import {extend,place,type Site} from './site-plan'
 import type {StudyDoc} from '../../sdk/studies'
 import type {Changes} from '../../sdk/studio'
 let {doc,s,set}:{doc:StudyDoc;s:Site;set:(changes:Changes)=>void}=$props()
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
 const last=$derived(String(doc.values['way'+placed]))
 const choices=$derived(joints(placed?last:v.nextWay))
 const selected=$derived(choices.find(c=>c.way===v.nextWay))
 function join(bypass=false){
  commit(()=>extend(s,bypass))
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
 <div class="bar">
  <b>{placed} / {limit} spans</b>
  <span>{s.p.label} · {s.supports.length} support {s.supports.length===1?'set':'sets'}</span>
 </div>
 {#if problem}<div role="alert">{problem}</div>{/if}
 <PipeSize values={doc.values} set={apply}/>
 {#if ready}
  {#if placed}
   <div class="bar"><b>Choose a joint</b><small>From the end of S{placed}</small></div>
   <div class="joints" role="group" aria-label="Choose a joint">
    {#each choices as choice}
     <button aria-pressed={v.nextWay===choice.way} onclick={()=>apply({nextWay:choice.way})}>
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d={choice.path}/></svg>
      {choice.name}
      <span>Toward {choice.way.toLowerCase()}</span>
     </button>
    {/each}
   </div>
   {#if !selected}<small>Choose a joint here to avoid reversing the pipe.</small>{/if}
  {:else}
   <div class="bar">
    <label>First direction
     <select value={v.nextWay} onchange={e=>apply({nextWay:e.currentTarget.value})}>
      {#each directions as way}<option>{way}</option>{/each}
     </select>
    </label>
    <small>Place the first pipe to choose a joint.</small>
   </div>
  {/if}
  <div class="bar">
   <SizeInput id="nextLength" label={placed?'Next pipe length':'First pipe length'} values={doc.values} set={apply} delta={.1}/>
   <button class="primary" disabled={placed>=limit||!selected} onclick={()=>join()}>
    {placed?last===v.nextWay?'Join straight pipe':'Add elbow + pipe':'Place first pipe'}
   </button>
  </div>
  {#if placed||s.objects.length}
   <div class="bar">
    {#if s.objects.length}<button onclick={()=>join(true)}>Route around obstacle</button>{/if}
    {#if placed}<button onclick={removeLast}>Remove last pipe</button>{/if}
   </div>
  {/if}
 {:else}
  <div>Vertical drop {s.equipment!.drop.toFixed(3)} m · Hood {v.hoodLength} × {v.hoodDepth} mm · {s.equipment!.hood.gross.toFixed(3)} m² gross</div>
  <small>To add a joint, remove the {v.station==='Grill'?'table and then the ':''}hood below. You can put it back at the new endpoint.</small>
 {/if}
 {#if placed}
  <details>
   <summary>Resize an existing pipe · {placed} placed</summary>
   {#each s.parts as part,i}
    <SizeInput id={'span'+(i+1)} label={part.id+' · '+doc.values['way'+(i+1)]} values={doc.values} set={apply} delta={.1}/>
   {/each}
  </details>
 {/if}
 <details>
  <summary>Room, start and supports · {v.width} × {v.depth} × {v.height} m</summary>
  {@render sizes(['width','depth','height','startX','wallGap','ceilingGap','spacing','gap'])}
  <small>Start offset is to the centre. Wall gap locates the first section. Clearance applies to obstacles. Check attachment and load capacity independently.</small>
 </details>
 <details>
  <summary>Column · {v.column==='On'?'In drawing':'Add obstacle'}</summary>
  {@render sizes(['columnX','columnZ','columnW','columnD'])}
  <button onclick={()=>apply({column:v.column==='On'?'Off':'On'})}>{v.column==='On'?'Remove column':'Add column'}</button>
  <small>Set the span to a point beyond the column, then choose Route around obstacle or join shorter sections yourself.</small>
 </details>
 <details>
  <summary>Hood and grill table · {v.rimLevel} m rim</summary>
  {@render sizes(['hoodLength','hoodDepth','hoodRise','rimLevel','benchWidth','benchDepth','benchHeight'])}
  <small>The top outlet matches the duct. The grill table is a layout reference and is excluded from pricing.</small>
 </details>
 <div class="bar">
  {#if ready}
   <button disabled={!placed} onclick={()=>commit(()=>({station:'Hood'}))}>Place hood at end</button>
  {:else if v.station==='Hood'}
   <button class="primary" onclick={()=>commit(()=>({station:'Grill'}))}>Add grill table</button>
   <button onclick={()=>apply({station:'Run'})}>Remove hood</button>
  {:else}
   <b>Hood + grill table</b><button onclick={()=>apply({station:'Hood'})}>Remove table</button>
  {/if}
 </div>
</div>
<style>
 .joints{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
 .joints button{display:flex;flex-direction:column;gap:3px;align-items:center;justify-content:center;min-height:72px;padding:6px 2px;font:600 13px system-ui}
 .joints button[aria-pressed=true]{background:#162123;color:white;border-color:#162123}
 .joints span{font:11px system-ui;opacity:.88}
 .joints svg{width:24px;height:24px;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;fill:none}
 .bar .primary{min-height:44px;flex:1 1 145px}
 .tools{display:grid;gap:10px;color:#1c2023;line-height:1.45}
 .bar,.sizes{display:flex;align-items:end;flex-wrap:wrap;gap:7px}
 .bar b{margin-right:auto}.sizes,label{flex:1 1 108px;min-width:0}
 label{font:12px/1.5 system-ui}
 button,input,select{display:block;color:#181b1d;background:#fff;font:inherit;border:1px solid #c5c9cc;border-radius:8px;min-height:42px;padding:7px 10px;box-sizing:border-box}
 select,input{width:100%;min-width:0;font-size:16px}
 button{cursor:pointer;font-weight:550}.primary{background:#182123;color:#fff;border-color:#182123}
 button:disabled{opacity:.42;cursor:default}
 details{border-top:1px solid #dce0e1}summary{font-weight:550;padding:10px 0 3px;cursor:pointer}
 details button,.sizes+small{margin-top:8px}
 small{display:block;color:#545f63;font:12px/1.5 system-ui}
 [role=alert]{padding:9px;background:#fff1da;border-radius:6px;color:#783d0d}
</style>
