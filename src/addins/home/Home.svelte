<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {onMount,tick,untrack} from 'svelte'
 import {requestSave,type Studio,type Changes} from '../../sdk/studio'
 import {DocumentService} from '../../sdk/documents'
 import {tableCSV} from '../../sdk/studies'
 import {readSpace,type SpaceFile} from '../../sdk/room-exchange'
 import {adapter,append,saveHome,finishCost,roomAt,type Home,type Command} from './model'
 import {fields,values,read} from './parameters'
 import {doorReview} from './align'
 import Plan from './Plan.svelte'
 let {studio,data}:{studio:Studio;data:Home}=$props()
 const host=untrack(()=>studio),service=new DocumentService().register(adapter)
 const owner=service.create(untrack(()=>data)),view=owner.attach(true)
 let snap=$state.raw(view.snapshot()),selected=$state(view.snapshot().value.rooms[0].space.id)
 let message=$state(''),section=$state(false),picker=$state<HTMLInputElement>()!
 let review=$state.raw<{space:SpaceFile;revision:number}>(),loading=0,visible=true
 const doc=$derived(snap.value),file=$derived(saveHome(doc)),cost=$derived(finishCost(doc)),model=$derived(cost.model)
 const node=$derived(roomAt(doc,selected)),current=$derived(model.rooms.find(p=>p.id===selected)!)
 const list=$derived(fields(doc).filter(f=>f.target===selected||f.target===doc.id).sort((a,b)=>Number(a.target===doc.id)-Number(b.target===doc.id))),formValues=$derived(values(doc))
 const source=$derived(review&&doc.rooms.find(p=>p.space.id===review?.space.id))
 let saved=saveHome(view.snapshot().value)
 const name=(id:string)=>roomAt(doc,id).name
 function perform(action:()=>void){
  try{message='';action()}catch(e){message=(e as Error).message}
 }
 function edit(changes:Changes){perform(()=>host.inputs!.apply(host.inputs!.propose(changes)))}
 function step(dir:1|-1){perform(()=>view.step(snap.revision,dir))}
 function select(id:string){selected=id;message=''}
 function commit(c:Command,key?:string,revision=snap.revision){
  perform(()=>{view.commit(revision,[c]);if(key)select(key)})
 }
 function add(level:number){
  const room=append(doc,level)
  commit({add:room},room.space.id)
 }
 function independent(){
  const newId=crypto.randomUUID()
  commit({detach:selected,newId},newId)
 }
 function locate(id:string){
  const f=fields(doc).find(f=>f.id===id)
  if(f&&f.target!==doc.id)select(f.target)
  void tick().then(()=>document.getElementById(host.instance+'-'+id)?.focus())
 }
 function choose(id:string,el:HTMLInputElement|HTMLSelectElement){
  edit({[id]:el instanceof HTMLInputElement&&el.type==='number'?el.valueAsNumber:el.value})
  el.value=String(formValues[id])
 }
 async function importRoom(){
  const f=picker.files?.[0],token=++loading,revision=snap.revision
  picker.value='';review=undefined
  if(!f)return
  try{
   if(f.size>20000)throw Error('Room snapshots are limited to 20 KB.')
   const space=readSpace(await f.text())
   if(!visible||token!==loading)return
   if(revision!==snap.revision)throw Error('Home changed. Import again.')
   message='';review={space,revision}
  }catch(e){if(visible&&token===loading)message=(e as Error).message}
 }
 function accept(){
  if(!review)return
  const {space,revision}=review
  if(source)commit({replace:space},space.id,revision)
  else perform(()=>commit({add:append(doc,node.level,space)},space.id,revision))
 }
 function download(filename:string,text:string){
  const a=document.createElement('a')
  a.download=filename
  a.href=URL.createObjectURL(new Blob([text],{type:filename.endsWith('csv')?'text/csv':'application/json'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 function schedule(){
  download('Home.csv',tableCSV([['Room','Level','Floor m²','Wall faces m²','Perimeter m','X m','Z m','Turn °','Source','Revision'],
   ...model.rooms.map(p=>[name(p.id),p.level,p.floor,p.interiorM2,p.perimeter,p.bounds.x,p.bounds.z,p.turn,p.id,p.space.revision])]))
 }
 function report(){
  download('Home-report.json',JSON.stringify({revision:snap.revision,home:doc,...cost,
   scope:'Schematic levels. Finishes only. No structure, stairs, labour, taxes or safety assessment.'},null,2))
 }
 onMount(()=>{
  host.visible(v=>{visible=v;loading++;review=undefined})
  host.dirty(()=>saved!==file)
  host.recovery?.bind(doc.id,()=>file)
  host.bind({document:doc.id,revision:()=>snap.revision,fields:()=>fields(doc),read:id=>read(doc,id),
   locate,undo:()=>step(-1),redo:()=>step(1),
   validate:changes=>{const copy=structuredClone(doc);adapter.apply(copy,{changes});adapter.validate(copy)},
   commit:changes=>view.commit(snap.revision,[{changes}])})
  view.subscribe(()=>{
   snap=view.snapshot()
   if(!snap.value.rooms.some(p=>p.space.id===selected))selected=snap.value.rooms[0].space.id
   review=undefined;host.recovery?.changed();host.changed()
  })
  return ()=>{visible=false;loading++;view.release();owner.close();service.unregister()}
 })
 const fmt=(v:number)=>+v.toFixed(2)
</script>
<div class="home">
 <header data-km-toolbar>
  <button aria-label="Apps and add-ins" onclick={()=>host.open('Apps')}><i class="km-k3d" aria-hidden="true"></i> Apps</button>
  <strong>Home Designer</strong><span class="grow"></span>
  <button onclick={()=>host.open('Inputs')}>Inputs</button>
  <button onclick={()=>step(-1)}>Undo</button><button onclick={()=>step(1)}>Redo</button>
  <button onclick={()=>requestSave(host,()=>{download('Home.kmhome',file);saved=file;host.changed()})}>Save home</button>
 </header>
 <div class="strip">
  <input hidden type="file" accept=".kmspace" bind:this={picker} onchange={importRoom}/>
  <button onclick={()=>picker.click()}>Import room</button>
  <button onclick={()=>add(node.level)}>Add room</button>
  <button disabled={model.levels.length>=4} onclick={()=>add(model.levels.length)}>Add level</button>
  <span class="grow"></span>
  <button onclick={()=>requestSave(host,()=>download('Room.kmspace',JSON.stringify(node.space)))}>Export room</button>
  <button onclick={()=>requestSave(host,schedule)}>Room CSV</button><button onclick={()=>requestSave(host,report)}>Cost report</button>
 </div>
 {#if review}
  {const r=$derived(review.space)}
  <div class="review">
   <b>{source?'Update '+source.name:'Add to level '+node.level}</b>
   <p>{r.plan.width} × {r.plan.depth} × {r.plan.height} m · {r.obstacles.length} bounds · {r.openings?.length??'Unknown'} openings</p>
   <p>Source {r.id} · {source?'current '+source.space.revision+' → ':''}revision {r.revision}. Geometry stays linked to this offline snapshot.</p>
   {#if !source}
    {const joined=$derived(doorReview(doc,selected,r))}
    {#if joined.room}
     {const candidate=$derived(joined.room)}
     <p>Across the door from {node.name} · X {fmt(candidate.x)} m · Z {fmt(candidate.z)} m · turn {candidate.turn}°. Confirm these are opposite sides of the same opening.</p>
     <button onclick={()=>commit({add:candidate},r.id,review!.revision)}>Join at doorway</button>
    {:else}<p>Door alignment unavailable. {joined.problem}</p>{/if}
   {/if}
   <button onclick={accept}>{source?'Replace snapshot':'Include room'}</button>
   <button onclick={()=>review=undefined}>Cancel import</button>
  </div>
 {/if}
 {#if message}<p class="warn" role="alert">{message}</p>{/if}
 <div class="layout">
  <div class="main">
   <div class="metrics" aria-live="polite">
    <div>All floors<b>{fmt(model.area)} m²</b></div><div>Shared walls<b>{fmt(model.sharedLength)} m</b></div>
    <div>Wall finish<b>{fmt(model.internalFaces)} m²</b></div><div>Finish estimate<b>₹{(cost.total/100).toLocaleString('en-IN')}</b></div>
   </div>
   <div class="viewer">
    <div class="tools">
     {#each model.levels as l}
      <button aria-pressed={!section&&node.level===l.level} onclick={()=>{section=false;select(model.rooms.find(p=>p.level===l.level)!.id)}}>Level {l.level}</button>
     {/each}
     <button aria-pressed={section} onclick={()=>section=!section}>Section</button>
    </div>
    <Plan {doc} {model} {current} {select} {section} {edit}/>
    {#if section}
     <p>Section at Z {doc.rates.cut} m · Schematic clear heights. Storeys stack at the tallest room, with no slab allowance.</p>
    {:else}
     <p>Drag in 5 cm steps or edit a position. Amber marks doors, blue marks windows and the dashed line marks the section.</p>
    {/if}
   </div>
   <div class="card">
    <strong>Room connections</strong>
    {#each model.edges as edge}
     <p class={{issue:edge.clash}}>{name(edge.a)} ↔ {name(edge.b)} · {fmt(edge.length)} m · {edge.clash?'Review unmatched opening':edge.aligned?'Matching doors':'Shared wall'}</p>
    {:else}<p>No shared walls.</p>{/each}
    <p>Combined wall length {fmt(model.wallLength)} m · Exposed boundary {fmt(model.outerLength)} m. Wall finishes count each inside face.</p>
    {#each cost.rows as line}<p>{line.sku} · {fmt(line.bill!)} m² with waste · ₹{(line.cost!/100).toLocaleString('en-IN')}</p>{/each}
    <small>Local rates cover flooring and wall finishes only. No labour, taxes or structural assessment. Room snapshots without openings use gross walls.</small>
   </div>
  </div>
  <div class="card inspector">
   <div class="tools" role="group" aria-label="Rooms">
    {#each doc.rooms as p}<button aria-pressed={p.space.id===selected} onclick={()=>select(p.space.id)}>L{p.level} · {p.name}</button>{/each}
   </div>
   <h2>{node.name}</h2>
   <p>{fmt(current.floor)} m² · {node.space.plan.shape} · {node.space.plan.width} × {node.space.plan.depth} m</p>
   {#if node.linked}
    <p>Snapshot {selected.slice(0,8)} · revision {node.space.revision} · {current.items.length} obstacle bounds</p>
    <button onclick={independent}>Detach and drop obstacle bounds</button>
   {:else}
    <div class="tools">
     {#each ['Door','Window'] as kind}
      <button onclick={()=>commit({opening:kind as 'Door'|'Window',id:selected})}>{current.portals.some(o=>o.kind===kind)?'Remove':'Add'} {kind.toLowerCase()}</button>
     {/each}
    </div>
   {/if}
   {#each list as f,i (f.id)}
    {#if !i||f.path.at(-1)!==list[i-1].path.at(-1)}<h3>{f.path.at(-1)}</h3>{/if}
    <label for={host.instance+'-'+f.id}>{f.label}
     {#if f.choices}
      <select id={host.instance+'-'+f.id} value={formValues[f.id]} onchange={e=>choose(f.id,e.currentTarget)}>
       {#each f.choices as option}<option>{option}</option>{/each}
      </select>
     {:else if f.type==='text'}
      <input id={host.instance+'-'+f.id} type="text" maxlength="36" value={String(formValues[f.id])} onchange={e=>choose(f.id,e.currentTarget)}/>
     {:else}
      <Quantity name={f.label} unit={f.unit} value={Number(formValues[f.id])} commit={node=>choose(f.id,node)}>
        <input id={host.instance+'-'+f.id} type="text" role="spinbutton" inputmode="decimal" aria-label={f.label} min={f.min} max={f.max} step={f.step??'any'}/>
      </Quantity>
     {/if}
    </label>
   {/each}
   <p>Use Inputs to apply several changes together. Level 0 is ground. Rotation uses 90° steps.</p>
   <button disabled={doc.rooms.length===1} onclick={()=>commit({remove:selected})}>Remove room</button>
  </div>
 </div>
</div>
<style>
 .home{height:100dvh;overflow:auto;color-scheme:light;background:#eef0f2;color:#202429;font:14px system-ui}
 header,.strip,.tools,.metrics,.review,label{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
 header,.strip,.review{padding:10px 18px;background:white;border-bottom:1px solid #ddd}
 header,button[aria-pressed=true]{background:#191b1e;color:white}header{height:auto;min-height:58px}
 .grow{flex:1}strong,h2{font:600 17px system-ui;letter-spacing:-.4px}
 button,input,select{border:1px solid #83878d66;color:inherit;padding:8px 10px;background:transparent;border-radius:7px;font:inherit;min-height:36px}
 button{cursor:pointer;overflow-wrap:anywhere}button:enabled:hover{border-color:currentColor}
 .layout{display:grid;grid-template-columns:minmax(0,1fr) 325px;gap:14px;max-width:1530px;margin:auto;padding:16px}
 .main{min-width:0;display:flex;flex-direction:column;gap:12px}
 .metrics,.viewer,.card{border:1px solid #dee0e2;border-radius:12px;background:white;overflow:hidden}
 .metrics,.card,.viewer .tools,.viewer p{padding:14px}
 .metrics{justify-content:space-around;color:#575d62}
 .metrics b{display:block;font-size:21px;font-weight:600;color:#1c1e22;font-variant-numeric:tabular-nums}
 .inspector{align-self:start;overflow-wrap:anywhere}.viewer p{margin:0}
 label{justify-content:space-between;flex-wrap:nowrap;font-size:13px;margin:8px 0}
 label :global(.km-value){width:93px;--km-input-height:36px}input{width:93px;cursor:text}select,input[type=text]{width:144px;appearance:auto}span{white-space:nowrap}
 h3{font:600 13px system-ui;border-top:1px solid #ddd;padding-top:14px;margin:16px 0 10px}
 p,small{line-height:1.5;color:#535b60;margin:8px 0}.warn,.issue{background:#fff0d7;color:#743f14;padding:10px}
 .warn{position:sticky;top:0;z-index:5;margin:0}
 @media(max-width:800px){label :global(.km-value){--km-input-height:44px}.layout{grid-template-columns:100%;padding:8px}button,input,select{min-height:44px}.metrics{justify-content:space-between}.metrics b{font-size:17px}header,.strip{padding:8px}.main{display:contents}.viewer{grid-row:2}.inspector{grid-row:3}}
</style>
