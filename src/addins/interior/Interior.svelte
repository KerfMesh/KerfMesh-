<script lang="ts">
 import {onMount,untrack} from 'svelte'
 import type {Studio,Field,Inputs,Proposal,Panel} from '../../sdk/studio'
 import {Journal} from '../../sdk/space'
 import {simulate,reactions,type Result} from '../../sdk/dynamics'
 import {fields,sample,validate,make,change,read,decode,items,clear,motion,quote,type Design,type Kind,type Item} from './design'
 import {csv,download,money,precision} from './quote'
 import type {Pose} from './scene'
 import {viewport,type Tool} from './viewport'
 import {fits} from './design'
 import Icon from './Icon.svelte'
 import ComponentTray from '../../sdk/ui/ComponentTray.svelte'
 import './style.css'
 let {studio}:{studio:Studio}=$props()
 const host=untrack(()=>studio)
 const providerId='KerfMesh Atelier'
 const tools:Tool[]=['Move','Orbit','Pan']
 const images=$state<Record<string,string>>({})
 let entries=$state.raw<ReturnType<Studio['catalog']['search']>>([])
 let tool=$state<Tool>('Move'),percent=$state(100),dragging=$state(false)
 let incoming:Item|undefined
 let history=new Journal(sample(),validate)
 let doc=$state.raw(history.value),saved=$state.raw(history.value)
 let revision=$state(0),selected=$state('sideboard'),tab=$state('Design'),view=$state('Room')
 let error=$state(''),night=$state(false),rates=$state(false),drawer=$state(false)
 let preview=$state.raw<Item>(),draft=$state<Proposal>(),pose=$state.raw<Pose>()
 let result=$state.raw<Result>(),running=$state(false),status=$state('')
 let job:AbortController|undefined,animation=0
 let canvas:HTMLCanvasElement,file:HTMLInputElement,side:HTMLElement,inputs:Inputs
 let scene:ReturnType<typeof viewport>|undefined
 const part=$derived(doc.parts.find(p=>p.id===selected))
 const valid=$derived(!preview||fits(doc,preview))
 const total=$derived(quote(doc))
 const alternative=$derived.by(()=>{
   if(!part||part.kind!=='Cabinet')return
   const copy=structuredClone(doc),finish=part.finish==='Oak'?'Walnut':'Oak'
   copy.parts.find(i=>i.id===part.id)!.finish=finish
   return {finish,cost:quote(copy).total}
 })
 const params=$derived(fields(doc))
 const canUndo=$derived.by(()=>{void revision;return history.canUndo})
 const canRedo=$derived.by(()=>{void revision;return history.canRedo})
 const staged=$derived.by(()=>{
   if(!draft)return
   const copy=structuredClone(doc);change(copy,draft.changes)
   try{validate(copy);return quote(copy).total}catch{return null}
 })
 const isCabinet=$derived(part?.kind==='Cabinet')
 const margins=$derived(part?clear(doc,part):0)
 function stop(){
   job?.abort();job=undefined;cancelAnimationFrame(animation)
   result=undefined;running=false;pose=undefined;status=''
 }
 function refresh(){
   dragging=false;incoming=undefined;stop();doc=history.value;revision++;draft=undefined;error='';preview=undefined
   if(!doc.parts.some(i=>i.id===selected))selected='room'
   scene?.update(doc);host.changed()
 }
 function transact(edit:(d:Design)=>void){history.change(edit);refresh()}
 function step(direction:1|-1){history.move(direction);refresh()}
 function bind(){
  inputs=host.bind({document:doc.id,revision:()=>revision,fields:()=>fields(doc),read:id=>read(doc,id),
    commit:v=>transact(d=>change(d,v)),undo:()=>step(-1),redo:()=>step(1),
    locate:id=>{
      const f=params.find(f=>f.id===id)
      if(!f)return
      if(f.path[1]==='Rates'||f.path[1]==='Budget'){tab='Budget';rates=f.path[1]==='Rates'}
      else if(f.path[1]==='Simulation')tab='Physics'
      else {selected=f.target;tab='Design'}
      drawer=true
      requestAnimationFrame(()=>side.querySelector<HTMLElement>('[data-field="'+id+'"]')?.focus())
    }})
 }
 function select(id:string,expand=true){
   selected=id;tab='Design';draft=undefined;error='';drawer=expand
   side?.scrollTo(0,0)
 }
 function setTab(t:string){tab=t;drawer=true;side?.scrollTo(0,0)}
 function edit(id:string,v:number|string|boolean){
   draft??=inputs.propose({})
   draft.changes[id]=v
   error=''
 }
 function attempt(fn:()=>void){try{error='';fn()}catch(e){error=(e as Error).message}}
 function cancel(){dragging=false;incoming=undefined;preview=undefined;draft=undefined;stop();error='';scene?.update(doc)}
 function insert(kind:Kind){
   if(draft){error='Apply or cancel your edits before placing a component.';return}
   cancel()
   if(doc.parts.length>=32){error='This preview supports 32 items.';return}
   let p=make(kind,doc.room.width*.7,doc.room.depth*.55)
   outer:for(let z=doc.room.depth-.25;z>.1;z-=.15)for(let x=doc.room.width-.25;x>.1;x-=.15){
     const next={...p,x:+x.toFixed(2),z:+z.toFixed(2)}
     if(clear(doc,next)>=.025&&fits(doc,next)){p=next;break outer}
   }
   preview=p;drawer=false;tool='Move';scene?.update(doc,p)
 }
 function place(expand=true){
   const p=preview
   if(!p)return
   attempt(()=>{
     const inserted=!doc.parts.some(i=>i.id===p.id)
     if(inserted){
       transact(d=>d.parts.push(p))
       host.catalog.placed(providerId,p.kind)
     }else inputs.apply(inputs.propose({[p.id+'.x']:p.x,[p.id+'.z']:p.z}))
     select(p.id,expand)})
 }
 function begin(item:Item){
   if(draft||running||preview)return false
   stop();preview=item;dragging=true
   return true
 }
 function drop(inside:boolean){
   if(!dragging)return
   const blocked=inside&&preview&&!fits(doc,preview)
   if(!inside||blocked){
     cancel()
     if(blocked)error='No space here. Drop on clear floor inside the room.'
   }else place(false)
 }
 function drag(item:{id:string},phase:'move'|'cancel'|'drop',x:number,y:number){
   if(phase==='cancel'){if(incoming)cancel();return}
   if(!incoming){
    if(draft||running||preview){error='Finish your current edit before placing a component.';return}
    if(doc.parts.length>=32){error='This preview supports 32 items.';return}
    incoming=make(item.id as Kind,0,0)
    stop();dragging=true;error=''
   }
   const target=scene?.target(x,y)
   if(target){preview=incoming;move(target.x,target.z)}
   else if(preview){preview=undefined;scene?.update(doc,undefined,undefined,true)}
   if(phase==='drop')drop(!!target)
 }
 function move(x:number,z:number){
   if(!preview)return
   error='';preview={...preview,x:+x.toFixed(2),z:+z.toFixed(2)}
   if(preview)scene?.update(doc,preview,undefined,true)
 }
 function save(){if(draft||preview){error='Apply or cancel changes before saving.';return}download('Interior.kmi',JSON.stringify(doc,null,2));saved=doc}
 async function open(f?:File){
   if(!f)return
   try{
    if(f.size>200000)throw Error('Maximum file size is 200 KB.')
    const next=decode(await f.text())
    if(host.signal.aborted||doc!==saved&&!confirm('Discard edits and open this design?'))return
    history=new Journal(next,validate);saved=next;selected=next.parts[0]?.id??'room'
    bind();refresh();changeView('Room');setTab('Design')
   }catch{error='Cannot open this design. Check the file version, dimensions and clearances.'}
   finally{file.value=''}
 }
 function changeView(mode:string){if(mode!=='Room'&&tool==='Orbit')tool='Move';view=mode;scene?.view(mode)}
 function panel(page:Panel){host.open(page)}
 async function test(kind:Pose['kind']){
   stop();error='';running=true;status='Solving at 120 Hz…'
   const ctl=job=new AbortController()
   const id=kind==='entry'?'entry':selected
   try{
    const study=motion(doc,id,kind,revision)
    const solved=await simulate(study,ctl.signal)
    if(ctl.signal.aborted||solved.revision!==revision)return
    result=solved
    const start=performance.now()
    const frame=(time:number)=>{
      const i=Math.min(solved.frames.length-1,Math.floor(Math.max(0,time-start)*solved.hz/1000))
      const f=solved.frames[i],value=kind==='slide'?f.center[2]-study.body.center[2]:f.angle
      pose={id,kind,value}
      const more=i<solved.frames.length-1
      scene?.update(doc,undefined,pose,more)
      status=(kind==='slide'?(value*1000).toFixed(1)+' mm':(value*180/Math.PI).toFixed(1)+'°')+' · '+(more?'Moving':solved.frames.some(f=>f.contact)?'Contact detected':'No contact detected')
      if(more)animation=requestAnimationFrame(frame)
      else running=false
    }
    animation=requestAnimationFrame(frame)
   }catch(e){if(!ctl.signal.aborted){running=false;status='';error=(e as Error).message}}
 }
 const support=$derived.by(()=>{
   if(!isCabinet||!part)return
   const p=part,w=p.width,d=p.depth,h=p.height
   const frame=650*.018*(2*w*d+3*(h-.16)*d+2*w*(h-.12)),drawerKg=4+doc.load
   const travel=pose?.id===p.id&&pose.kind==='slide'?pose.value:0
   const offset=(d-.128)/2+drawerKg*travel/(frame+drawerKg)
   return reactions((frame+drawerKg)*9.80665,d-.128,offset)
 })
 function keys(e:KeyboardEvent){
  if(!canvas?.clientWidth||document.querySelector('dialog[open]'))return
  if(e.key==='Escape'){scene?.abort();cancel();drawer=false}
  if(dragging)return
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)){
   if(e.key==='+'||e.key==='=')scene?.zoom(1.25)
   if(e.key==='-')scene?.zoom(.8)
   if(e.key==='0')changeView(view)
  }
  if(e.ctrlKey||e.metaKey){
   if(e.key.toLowerCase()==='s'){e.preventDefault();save()}
   if(e.key.toLowerCase()==='k'){e.preventDefault();panel('Apps')}
   if(e.key.toLowerCase()==='z'&&!(e.target instanceof HTMLInputElement)){e.preventDefault();step(e.shiftKey?1:-1)}
  }
  if(preview&&e.key==='Enter'&&e.target===canvas)place()
 }
 onMount(()=>{
   bind()
   scene=viewport(canvas,{select,move,begin,drop,tool:()=>tool,magnify:v=>percent=v,
     thumbnail:(kind,url)=>images[providerId+'/'+kind]=url,
     fail:()=>error='Room renderer unavailable. Reopen the add-in.'})
   scene.update(doc)
   host.dirty(()=>doc!==saved||!!draft||!!preview)
   host.visible(v=>{scene?.visible(v);if(!v&&running)cancel()})
   const protect=(e:BeforeUnloadEvent)=>{if(doc!==saved||draft){e.preventDefault();e.returnValue=true}}
   window.addEventListener('beforeunload',protect,{signal:host.signal})
   const unregister=host.catalog.register({id:providerId,items,thumbnail:i=>images[providerId+'/'+i.id],preview:i=>insert(i.id as Kind),cancel,drag})
   entries=host.catalog.search()
   return ()=>{unregister();stop();scene?.dispose()}
 })
</script>
<svelte:window onkeydown={keys}/>
{#snippet field(f:Field)}
 {const v=$derived(draft?.changes[f.id]??read(doc,f.id))}
 <label class="parameter">{f.label}
  {#if f.type==='choice'}
    <select data-field={f.id} value={String(v)} onchange={e=>edit(f.id,e.currentTarget.value)}>
     {#each f.choices??[] as choice}<option>{choice}</option>{/each}
    </select>
  {:else if f.type==='boolean'}
    <input data-field={f.id} type="checkbox" checked={!!v} onchange={e=>edit(f.id,e.currentTarget.checked)}/>
  {:else}
    <span><input data-field={f.id} type="number" min={f.min} max={f.max} step={f.step} value={Number(v)} oninput={e=>edit(f.id,e.currentTarget.valueAsNumber)}/><small>{f.unit}</small></span>
  {/if}
 </label>
{/snippet}
<div class={['interior',{night}]}>
 <div class="topline">
  <button class="brand" aria-label="Apps and add-ins" onclick={()=>panel('Apps')}><Icon name="mesh" size={25}/> <span>KerfMesh</span></button>
  <div class="name">Interior Designer</div>
  <button aria-label="Undo design" disabled={!canUndo} onclick={()=>step(-1)}><Icon name="undo"/></button>
  <button aria-label="Redo design" disabled={!canRedo} onclick={()=>step(1)}><Icon name="redo"/></button>
  <div class="grow"></div>
  <button class="inputBtn" aria-label="Inputs" onclick={()=>panel('Inputs')}><Icon name="inputs"/><span>Inputs</span></button>
  <button aria-label="Open" onclick={()=>file.click()}><Icon name="folder"/><span>Open</span></button>
  <input type="file" hidden accept=".kmi,.json" bind:this={file} onchange={()=>open(file.files?.[0])}/>
  <button class="paper" disabled={!!draft||!!preview} onclick={save}><Icon name="save"/>Save{doc!==saved?' •':''}</button>
 </div>
 <div class={["atelier",{expanded:drawer}]}>
  <ComponentTray catalog={host.catalog} {entries} {images} open={()=>panel('Library')} disabled={!!draft||running||!!preview&&!dragging}/>
  <div class="stage">
   <div class="hud">
    <div class="roomLabel"><Icon name="room"/> Living room <small>{precision(doc.room.width*doc.room.depth)} m²</small></div>
    <div class="pills">
     {#each ['Room','Plan','Front'] as mode}<button aria-pressed={view===mode} onclick={()=>changeView(mode)}>{mode}</button>{/each}
    </div>
    <button class="bulb" aria-label="Toggle lighting" onclick={()=>{night=!night;scene?.lighting(night)}}><Icon name={night?'moon':'sun'}/><span>{night?'Evening':'Daylight'}</span></button>
   </div>
   <canvas aria-label="Interactive room" bind:this={canvas} tabindex="0" class={{placing:!!preview,pan:tool==='Pan'}}></canvas>
   {#if dragging}
    <div class={['dropHint',{blocked:!valid}]} role="status">
     {preview?valid?preview.kind+' · '+preview.x.toFixed(2)+' × '+preview.z.toFixed(2)+' m':'Blocked · Find clear floor':'Drag onto the floor'}
    </div>
   {:else if preview}
    <div class="placingBar">
     <span>{valid?preview.kind:'Blocked'} · {preview.x} × {preview.z} m</span>
     <button aria-label="Left" onclick={()=>move(preview!.x-.05,preview!.z)}>←</button>
     <button aria-label="Back" onclick={()=>move(preview!.x,preview!.z-.05)}>↑</button>
     <button aria-label="Near" onclick={()=>move(preview!.x,preview!.z+.05)}>↓</button>
     <button aria-label="Right" onclick={()=>move(preview!.x+.05,preview!.z)}>→</button>
     <button onclick={cancel}>Cancel</button><button class="primaryKM" disabled={!valid} onclick={()=>place()}>Place</button>
    </div>
   {/if}
   <div class="zoom" role="group" aria-label="Room navigation">
    {#each tools as t}
     <button title={t==='Move'?'Move furniture or orbit on empty space':t} aria-label={t+' tool'}
      aria-pressed={tool===t} disabled={(view!=='Room'||!!preview)&&t==='Orbit'}
      onclick={()=>tool=t}><Icon name={t}/><span>{t}</span></button>
    {/each}
    <i></i>
    <button aria-label="Zoom out" title="Zoom out (−)" disabled={percent<=35} onclick={()=>scene?.zoom(.8)}><Icon name="minus"/></button>
    <output aria-label="Magnification">{percent}%</output>
    <button aria-label="Zoom in" title="Zoom in (+)" disabled={percent>=600} onclick={()=>scene?.zoom(1.25)}><Icon name="plus"/></button>
    <i></i>
    <button aria-label="Fit" title="Fit room (0)" onclick={()=>changeView(view)}><Icon name="fit"/><span>Fit</span></button>
   </div>
   {#if !preview&&!dragging}
    <div class="footnote">{tool==='Pan'?'Drag to pan':tool==='Orbit'?'Drag to orbit':view!=='Room'?'Drag furniture or pan on empty space':'Drag furniture to move · Drag empty space to orbit'} · Scroll or pinch to zoom</div>
   {/if}
   {#if !preview&&!dragging&&!drawer}<div class="touchHint">Drag a piece into the room · Pinch to zoom</div>{/if}
   {#if error}<div role="alert"><button class="issue" onclick={()=>error=''}>{error} ×</button></div>{/if}
  </div>
  <div class={['inspector',{drawer}]}>
   <div class="sections">
    {#each ['Design','Physics','Budget'] as t}<button aria-pressed={tab===t} onclick={()=>setTab(t)}>{t}</button>{/each}
    <button class="collapse" aria-label={drawer?'Collapse tools':'Expand tools'} onclick={()=>drawer=!drawer} aria-expanded={drawer}><Icon name={drawer?'down':'up'}/></button>
   </div>
   <div class="options" bind:this={side}>
    {#if tab==='Design'}
     <div class="eyebrow"><Icon name="layers" size={16}/> Scene <small>{doc.parts.length} objects</small></div>
     <div class="sceneList">
      <button aria-pressed={!part} onclick={()=>select('room')}><Icon name="room"/>Living room <small>{precision(doc.room.width*doc.room.depth)} m²</small></button>
      {#each doc.parts as item,i}
       <button aria-pressed={selected===item.id} onclick={()=>select(item.id)}>{#if images[providerId+'/'+item.kind]}<img alt="" src={images[providerId+'/'+item.kind]}/>{/if}{item.kind} {i+1}<small>{item.finish}</small></button>
      {/each}
     </div>
     <div class="eyebrow">{part?.kind??'Room'} properties</div>
     {#each params.filter(f=>f.target===selected) as f (f.id)}{@render field(f)}{/each}
     {#if part}
      <p>Nearest clearance · {precision(margins*1000)} mm</p>
      <div class="controlrow">
       <button onclick={()=>{cancel();tool='Move';preview=part;drawer=false;scene?.update(doc,preview)}}>Move</button>
       <button onclick={()=>transact(d=>d.parts=d.parts.filter(i=>i.id!==selected))}>Remove</button>
      </div>
      {#if isCabinet}<button class="wide" onclick={()=>setTab('Physics')}>Test door & drawer →</button>{/if}
     {/if}
    {:else if tab==='Physics'}
     <div class="eyebrow">RIGID BODY · RAPIER</div>
     <h2>Clearance study</h2>
     <p>Test one joint against the room’s furniture. Select a cabinet for door and drawer tests.</p>
     {#each doc.parts.filter(p=>p.kind==='Cabinet') as p}
      <button class="wide" aria-pressed={p.id===selected} onclick={()=>{cancel();selected=p.id}}>▥　{p.finish} cabinet · {p.x} m</button>
     {/each}
     {@render field(params.find(f=>f.id==='load')!)}
     <div class="controlrow">
      <button disabled={!isCabinet||running||!!draft} onclick={()=>test('hinge')}>Swing door</button>
      <button disabled={!isCabinet||running||!!draft} onclick={()=>test('slide')}>Slide drawer</button>
     </div>
     <button class="wide" disabled={running||!!draft} onclick={()=>test('entry')}>Test room door</button>
     {#if status}<div role="status" class="readout">{status}</div><button class="wide" onclick={cancel}>{running?'Stop':'Reset pose'}</button>{/if}
     {#if result}<p>{result.engine} · {result.hz} Hz · {result.frames.length} frames</p>{/if}
     {#if support}
      <div class="eyebrow">ESTIMATED SUPPORT LOADS</div>
      <p>Rear {support.left.toFixed(1)} N · Front {support.right.toFixed(1)} N</p>
      <p>{support.outside?'Resultant outside base. Check tipping.':'Resultant inside base.'} Static two-support approximation. Assumes 650 kg/m³ panels and a 4 kg empty drawer.</p>
     {/if}
     <p>Box colliders · one driven joint · friction 0.45. Decorative details and internal fittings excluded. Verify before fabrication.</p>
    {:else}
     <div class="eyebrow">ROOM ESTIMATE · INR</div>
     <h2>{money(total.total)}</h2>
     <p>{total.variance===null?'Missing prices':money(Math.abs(total.variance))+(total.variance<0?' over budget':' remaining')}</p>
     <button class="wide primaryKM" disabled={!!draft} onclick={()=>download('Room-estimate.csv',csv(doc))}>Export itemized CSV</button>
     <button class="wide" disabled={!!draft} onclick={()=>window.print()}>Print estimate</button>
     <div class="eyebrow">PURCHASE QUANTITIES</div>
     {#each total.rows as row}
      <div class="costrow"><div>{row.sku}<small>{precision(row.net)} → {precision(row.bill??0)} {row.unit} · {money(row.price)}/{row.unit}</small></div><b>{money(row.cost)}</b></div>
     {/each}
     <div class="costrow">Materials <b>{money(total.subtotal)}</b></div>
     <div class="costrow">Tax <b>{money(total.tax)}</b></div>
     <div class="eyebrow">BY COMPONENT · MATERIALS</div>
     {#each [...total.allocation] as [id,cost]}
      <div class="costrow">{id==='Room'?'Room':doc.parts.find(p=>p.id===id)?.kind+' '+(doc.parts.findIndex(p=>p.id===id)+1)}<b>{money(cost)}</b></div>
     {/each}
     {#if alternative}<p>With {alternative.finish} on the selected cabinet · {money(alternative.cost)}</p>{/if}
     <div class="eyebrow">BUDGET SETTINGS</div>
     {#each params.filter(f=>f.path[1]==='Budget') as f}{@render field(f)}{/each}
     <button class="wide" aria-expanded={rates} onclick={()=>rates=!rates}>Edit rates {rates?'−':'+'}</button>
     {#if rates}{#each params.filter(f=>f.path[1]==='Rates') as f}{@render field(f)}{/each}{/if}
     <p>Illustrative local rates · {doc.date}. Finish allowances and hardware estimates exclude staging decor, lighting, curtains and installation beyond entered labor.</p>
    {/if}
   </div>
   {#if draft}
    <div class="pending">Proposed · {staged===null?'Check dimensions':money(staged??null)}
     <div class="controlrow"><button onclick={()=>draft=undefined}>Cancel</button>
     <button class="primaryKM" onclick={()=>attempt(()=>inputs.apply(draft!))}>Apply changes</button></div>
    </div>
   {:else}
    <button class="summary" onclick={()=>setTab('Budget')}>Room estimate <b>{money(total.total)} ↗</b></button>
   {/if}
  </div>
 </div>
</div>
