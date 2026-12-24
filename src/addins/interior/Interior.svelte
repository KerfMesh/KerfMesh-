<script lang="ts">
 import {onMount,untrack} from 'svelte'
 import type {Studio,Field,Inputs,Proposal,Panel} from '../../sdk/studio'
 import {Journal} from '../../sdk/space'
 import type {Result} from '../../sdk/dynamics'
 import type {DraftRoom,Palette} from './reconstruct'
 import type {Observation} from '../../sdk/capture'
 import {measurable,fields,sample,validate,make,change,read,decode,serialize,items,clear,quote,type Design,type Kind,type Item} from './design'
 import type {Review} from './pricing'
 import {download,money,precision} from './format'
 import type {Pose} from './scene'
 import {directions,type Direction} from './directions'
 import {viewport,type Tool} from './viewport'
 import {fits,clearance,emptyRoom,quantities} from './design'
 import {angle,nearest,align,duplicate,addCopy,unlink,withPiece,type Side} from './layout'
 import type {Shelf} from './shelf'
 import {libraryKey} from './library-key'
 import Icon from './Icon.svelte'
 import ComponentTray from '../../sdk/ui/ComponentTray.svelte'
 import './style.css'
 let {studio,initial}:{studio:Studio;initial?:Design}=$props()
 const host=untrack(()=>studio)
 const savedProvider='On this device'
 let shelf=$state.raw<Shelf>()
 let awake=false,manage=$state(false)
 let removeLocal:(()=>void)|undefined
 async function loadShelf(save?:Item){
   try{
    if(!shelf){
     if(!save&&!localStorage.getItem(libraryKey))return
     const {Shelf,restore}=await import('./shelf')
     if(!awake||host.signal.aborted)return
     if(!shelf){
      const local=new Shelf(localStorage)
      removeLocal=host.catalog.register({id:savedProvider,items:local.items,
       configure:async d=>(await import('./configure')).configure(restore(local.find(d),0,0),p=>insert(p.kind,p)),
       thumbnail:d=>images[providerId+'/'+local.find(d).recipe.kind],
       preview:d=>{const p=restore(local.find(d),doc.room.width/2,doc.room.depth/2);insert(p.kind,p)},
       drag:(d,phase,x,y)=>drag(d,phase,x,y,!incoming&&phase!=='cancel'?restore(local.find(d),0,0):undefined),
       remove:d=>local.remove(d.id,d.version),cancel})
      shelf=local
     }
    }else if(!save)shelf.refresh()
    if(save&&save===part&&!busyEdit){shelf.save(save);host.open('Library')}
    host.changed()
   }catch{if(save)error='Could not save the component. Check device storage and the 64-item limit.'}
 }
 function recordPlacement(p:Item){
   if(p.kind!=='Object')host.catalog.placed(p.definition?savedProvider:providerId,p.definition?.id??p.kind)
 }
 const providerId='KerfMesh Atelier'
 const tools:Tool[]=['Move','Orbit','Pan']
 const images=$state<Record<string,string>>({})
 let entries=$state.raw<ReturnType<Studio['catalog']['search']>>([])
 let tool=$state<Tool>('Move'),percent=$state(100),dragging=$state(false)
 let scanning=$state.raw<Proposal>()
 let scanCommit:{layout?:DraftRoom;palette?:Palette}|undefined
 let positioning=$state(false)
 function openScan(position=false){
   if((busyEdit&&!(position&&preview))||measuring)return
   positioning=position
   resetStudy();manualMenu=false;scanning=inputs.propose({})
 }
 function positionScan(item:Item){
   if(!scanning||scanning.revision!==revision||focus?.id!==item.id||scanning.document!==doc.id)
    throw Error('Layout changed. Start again.')
   scanning=undefined;drawer=false;stagePiece(item)
 }
 function acceptScan(layout?:DraftRoom,palette?:Palette){
   if(!scanning||busyEdit||(!layout&&!palette))throw Error('Room changed. Start another scan.')
   const {width,depth,height}=layout?.room??doc.room
   scanCommit={layout,palette}
   try{
    inputs.apply({...scanning,changes:layout?{'room.width':width,'room.depth':depth,'room.height':height,'room.openings':layout.room.openings,'room.decor':layout.room.decor}:
     {'room.useColours':true}})
    scanning=undefined
    if(layout){select('room',false);changeView('Room')}
   }finally{scanCommit=undefined}
 }
 let measuring=$state.raw<{proposal:Proposal;target:string}>()
 let observation:{id:string;reading:Observation}|undefined
 function openRuler(){
   if(busyEdit)return
   measuring={target:selected,proposal:inputs.propose({})}
 }
 function acceptReading(id:string,reading:Observation){
   if(!measuring||selected!==measuring.target||busyEdit||
     !params.some(f=>f.id===id&&f.target===selected&&measurable(f)))throw Error('Selection changed. Reopen the ruler.')
   observation={id,reading}
   try{
     inputs.apply({...measuring.proposal,changes:reading.source==='Tracked AR'?{[id]:reading.metres}:{[id]:reading.metres,'room.referenceMm':Math.round(reading.referenceM*1000)}})
     measuring=undefined
   }finally{observation=undefined}
 }
 let replacing=$state(false),manualMenu=$state(false)
 const sides:Side[]=['Left','Back','Right','Front','Centre']
 let incoming:Item|undefined
 let history=new Journal(untrack(()=>initial??sample()),validate)
 let doc=$state.raw(history.value),saved=$state.raw(history.value)
 let revision=$state(0),selected=$state(history.value.parts[0]?.id??'room'),tab=$state('Design'),view=$state('Room')
 let error=$state(''),night=$state(false),rates=$state(false),drawer=$state(false)
 let preview=$state.raw<Item>(),draft=$state<Proposal>(),pose=$state.raw<Pose>()
 let result=$state.raw<Result>(),running=$state(false),status=$state('')
 let displaced=$state.raw<Item>(),proposal=$state.raw<Item>()
 let picking=$state(false)
 let job:AbortController|undefined,animation=0
 let canvas:HTMLCanvasElement,file:HTMLInputElement,side:HTMLElement,inputs:Inputs
 let scene:ReturnType<typeof viewport>|undefined
 let cameraTick=$state(0)
 let turning=$state(false)
 let spin:{id:number;initial:Item;before?:Item;x:number;y:number;start:number;originX:number;originY:number}|undefined
 const part=$derived(doc.parts.find(p=>p.id===selected))
 const targetName=$derived(part?part.kind+' '+(doc.parts.indexOf(part)+1):doc.room.openings?'Room door':'Room')
 const valid=$derived(!preview||fits(doc,preview))
 const focus=$derived(preview??part)
 const outline=$derived.by(()=>{
   void cameraTick
   if(tab==='Physics'&&part)return scene?.outline(displaced??part)
   if(focus&&tool==='Move'&&tab==='Design'&&!running&&!pose&&!draft)
     return scene?.outline(focus)
 })
 const warning=$derived(preview&&!valid?clearance(doc,preview).label:'')
 const total=$derived(quote(doc))
 const areas=$derived(quantities(doc))
 const impact=$derived.by(()=>{
   if(!preview||turning||dragging)return ''
   const projected=quote(withPiece(doc,preview)).total
   if(projected===null||total.total===null)return 'Incomplete'
   const delta=projected-total.total
   return delta?(delta>0?'+':'−')+money(Math.abs(delta)):''
 })
 const planGuide=$derived.by(()=>{
   void cameraTick
   return view==='Plan'&&!preview?scene?.dimensions():undefined
 })
 let card:Review|undefined
 function applyRates(review:Review,snapshot:Design,expected:number){
   if(doc!==snapshot||revision!==expected||busyEdit)throw Error('Room changed. Review the rate card again.')
   card=review
   try{inputs.apply(inputs.propose(review.edits))}finally{card=undefined}
 }
 const busyEdit=$derived(!!draft||!!preview||running)
 const previewChange=$derived(!!preview&&doc.parts.some(p=>p.id===preview?.id&&p.kind!==preview?.kind))
 const params=$derived(fields(doc))
 const canUndo=$derived.by(()=>{void revision;return history.canUndo})
 const canRedo=$derived.by(()=>{void revision;return history.canRedo})
 const staged=$derived.by(()=>{
   if(!draft)return
   const copy=structuredClone(doc)
   try{change(copy,draft.changes);validate(copy);return quote(copy).total}catch{return null}
 })
 const isCabinet=$derived(part?.kind==='Cabinet')
 const margins=$derived(part?clear(doc,part):0)
 const studyGap=$derived(part?clearance(doc,displaced??part):undefined)
 function stop(){
   job?.abort();job=undefined;cancelAnimationFrame(animation)
   result=undefined;running=false;pose=undefined;status='';displaced=proposal=undefined
 }
 function resetStudy(){
   if(job||status){stop();scene?.update(doc)}
 }
 function pickTarget(id:string){
   if(draft){error='Apply or cancel your edits before switching components.';return}
   resetStudy();selected=id;error='';picking=false;drawer=true
   side?.scrollTo(0,0)
 }
 function refresh(){
   manage=false;replacing=manualMenu=false;spin=undefined;turning=false;dragging=false;incoming=undefined;stop();doc=history.value;revision++;draft=undefined;error='';preview=undefined
   if(!doc.parts.some(i=>i.id===selected))selected='room'
   scene?.update(doc);host.changed()
 }
 function transact(edit:(d:Design)=>void){history.change(edit);refresh()}
 function step(direction:1|-1){history.move(direction);refresh()}
 function bind(){
  inputs=host.bind({document:doc.id,revision:()=>revision,fields:()=>fields(doc),read:id=>read(doc,id),
    validate:v=>{
     if(scanCommit)return
     const copy=structuredClone(doc);change(copy,v,observation);validate(copy)
    },
    commit:v=>transact(d=>{
     if(scanCommit?.layout){
      d.room=structuredClone(scanCommit.layout.room);d.parts=structuredClone(scanCommit.layout.parts)
     }
     if(scanCommit?.palette)Object.assign(d.room,scanCommit.palette,{useColours:true})
     change(d,v,observation)
     if(card){d.pricing=card.pricing;d.date=card.date}
    }),undo:()=>step(-1),redo:()=>step(1),
    locate:id=>{
      const f=params.find(f=>f.id===id)
      if(!f)return
      if(draft||preview){error='Finish or cancel your edit before locating another input.';return}
      resetStudy();picking=false
      if(f.path[1]==='Rates'||f.path[1]==='Budget'){tab='Budget';rates=f.path[1]==='Rates'}
      else if(f.path[1]==='Simulation'){selected=f.target;tab='Physics';tool='Move'}
      else {selected=f.target;tab='Design'}
      drawer=true
      requestAnimationFrame(()=>side.querySelector<HTMLElement>('[data-field="'+id+'"]')?.focus())
    }})
 }
 function select(id:string,expand=true){
   manage=false;replacing=manualMenu=false
   if(preview)cancel()
   if(draft&&id!==selected){error='Apply or cancel the current edits before switching objects.';return}
   resetStudy();selected=id;tab='Design';error='';drawer=expand
   side?.scrollTo(0,0)
 }
 function setTab(t:string){
   if(preview){error='Finish or cancel placement first.';return}
   if(tab!==t)resetStudy()
   if(t==='Physics')tool='Move'
   picking=false;tab=t;drawer=true;side?.scrollTo(0,0)
 }
 function edit(id:string,v:number|string|boolean){
   if(preview){error='Finish placement or cancel it before editing properties.';return}
   resetStudy();draft??=inputs.propose({})
   draft.changes[id]=v
   error=''
 }
 function attempt(fn:()=>void){try{error='';fn()}catch(e){error=(e as Error).message}}
 function cancel(){manualMenu=replacing=false;turning=false;spin=undefined;dragging=false;incoming=undefined;preview=undefined;draft=undefined;stop();error='';scene?.update(doc)}
 function manual(empty:boolean){
   if(busyEdit)return
   if(empty)transact(emptyRoom)
   select('room');changeView('Plan')
   requestAnimationFrame(()=>inputs.locate('room.width'))
 }
 function arrange(next:Item){
   if(busyEdit)return
   replacing=manualMenu=false
   drawer=false;stagePiece(next)
 }
 function swap(kind:Kind){
   if(!part)return
   arrange({...make(kind,part.x,part.z,part.id),rotation:part.rotation})
 }
 function insert(kind:Kind,custom?:Item){
   if(draft){error='Apply or cancel your edits before placing a component.';return}
   cancel()
   if(doc.parts.length>=32){error='This preview supports 32 items.';return}
   let p=custom??make(kind,doc.room.width*.7,doc.room.depth*.55)
   outer:for(let z=doc.room.depth-.25;z>.1;z-=.15)for(let x=doc.room.width-.25;x>.1;x-=.15){
     const next={...p,x:+x.toFixed(2),z:+z.toFixed(2)}
     if(clear(doc,next)>=.025&&fits(doc,next)){p=next;break outer}
   }
   arrange(p)
 }
 function place(expand=true){
   const p=preview
   if(!p||!valid)return
   attempt(()=>{
     const inserted=!doc.parts.some(i=>i.id===p.id)
     if(inserted){
       transact(d=>addCopy(d,p,selected))
       recordPlacement(p)
     }else if(previewChange){
       transact(d=>{unlink(d,p.id);d.parts=withPiece(d,p).parts})
       recordPlacement(p)
     }else{
       const original=doc.parts.find(i=>i.id===p.id)!
       const changes:Record<string,number>={}
       for(const key of ['rotation','x','z'] as const)if(p[key]!==original[key])changes[p.id+'.'+key]=p[key]
       if(Object.keys(changes).length)inputs.apply(inputs.propose(changes))
       else cancel()
     }
     select(p.id,expand)})
 }
 function stagePiece(p:Item,quick=false){
   stop();error='';tool='Move';tab='Design';preview=p
   scene?.update(doc,p,undefined,quick)
 }
 function findSpace(){
   if(!preview)return
   const next=nearest(doc,preview)
   if(next)stagePiece(next)
   else error='No free position at this angle. Try a different rotation.'
 }
 function rotate(delta:number){
   if(!focus||dragging||draft||turning||running)return
   const pending=!!preview
   stagePiece({...focus,rotation:angle(focus.rotation+delta)})
   if(!pending&&valid)place(drawer)
   else if(!valid)drawer=false
 }
 function turnStart(e:PointerEvent){
   if(!outline||!focus||e.button!==0||spin||dragging)return
   const el=e.currentTarget as HTMLButtonElement
   const bounds=el.parentElement!.getBoundingClientRect()
   const x=bounds.left+outline.center.x,y=bounds.top+outline.center.y
   spin={id:e.pointerId,initial:focus,before:preview,x,y,start:Math.atan2(e.clientY-y,e.clientX-x),originX:e.clientX,originY:e.clientY}
   el.setPointerCapture(e.pointerId)
 }
 function turnMove(e:PointerEvent){
   if(!spin||spin.id!==e.pointerId)return
   if(!turning&&Math.hypot(e.clientX-spin.originX,e.clientY-spin.originY)<4)return
   turning=true
   const delta=(Math.atan2(e.clientY-spin.y,e.clientX-spin.x)-spin.start)*180/Math.PI
   const rotation=angle(spin.initial.rotation+delta,e.shiftKey?'Free':doc.snapAngle)
   if(preview?.rotation!==rotation)stagePiece({...spin.initial,rotation},true)
 }
 function turnEnd(e:PointerEvent,abort=false){
   if(!spin||spin.id!==e.pointerId)return
   if(!abort)turnMove(e)
   const {before}=spin,moved=turning
   spin=undefined;turning=false
   if(abort){preview=before;scene?.update(doc,before);return}
   if(!moved)rotate(90)
   else if(!before&&valid)place(drawer)
   else if(!valid)drawer=false
 }
 function begin(item:Item){
   if(tab==='Physics'||draft||running||preview)return false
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
 function drag(item:{id:string},phase:'move'|'cancel'|'drop',x:number,y:number,custom?:Item){
   if(phase==='cancel'){if(incoming)cancel();return}
   if(!incoming){
    if(draft||running||preview){error='Finish your current edit before placing a component.';return}
    if(doc.parts.length>=32){error='This preview supports 32 items.';return}
    incoming=custom??make(item.id as Kind,0,0)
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
 function save(){if(draft||preview){error='Apply or cancel changes before saving.';return}attempt(()=>{download('Interior.kmi',serialize(doc));saved=doc})}
 let opening=0
 async function open(f?:File){
   if(!f)return
   file.value=''
   if(busyEdit){error='Finish or cancel your edits first.';return}
   const request=++opening,at=revision
   try{
    if(f.size>200000)throw Error('Maximum file size is 200 KB.')
    const next=decode(await f.text())
    if(host.signal.aborted||request!==opening)return
    if(at!==revision||busyEdit){error='Design changed. Choose the file again.';return}
    if(doc!==saved&&!confirm('Discard edits and open this design?'))return
    history=new Journal(next,validate);saved=next;selected=next.parts[0]?.id??'room'
    bind();refresh();changeView('Room');setTab('Design')
   }catch{if(request===opening)error='Cannot open this design. Check the file version, dimensions and clearances.'}

 }
 function changeView(mode:string){if(mode!=='Room'&&mode!=='Lens'&&tool==='Orbit')tool='Move';view=mode;scene?.view(mode)}
 function panel(page:Panel){if(running)resetStudy();host.open(page)}
 async function test(kind:Pose['kind']|Direction){
   if(draft||preview||running||tab!=='Physics')return
   resetStudy();error='';running=true;picking=false;status='Solving at 120 Hz…'
   const ctl=job=new AbortController(),id=selected,rev=revision
   const stale=()=>ctl.signal.aborted||rev!==revision||selected!==id||tab!=='Physics'
   try{
    const joint=kind==='entry'||kind==='hinge'||kind==='slide'?kind:undefined
    const [{simulate},adapter]=await Promise.all([import('../../sdk/dynamics'),joint?import('./joints'):import('./push')])
    if(stale())return
    const push='pushStudy' in adapter?adapter.pushStudy(doc,id,kind as Direction,rev):undefined
    const study='motion' in adapter?adapter.motion(doc,id,joint!,rev):push!.study
    const solved=await simulate(study,ctl.signal)
    if(stale()||solved.revision!==rev)return
    result=solved
    const hit=solved.frames.find(f=>f.contact)
    const obstacle=push&&hit?.hit!==undefined?push.labels[hit.hit]:undefined
    const contact=obstacle?'Contact with '+obstacle:hit?'Contact detected':'No obstruction'
    const end=push&&'safePosition' in adapter?adapter.safePosition(doc,push,solved.frames):undefined
    const start=performance.now()
    const frame=(time:number)=>{
      if(stale())return
      const i=Math.min(solved.frames.length-1,Math.floor(Math.max(0,time-start)*solved.hz/1000))
      const f=solved.frames[i],more=i<solved.frames.length-1
      let measure:string
      if(push&&'position' in adapter){
       displaced=more?adapter.position(push,f):end??push.selected
       const distance=Math.hypot(displaced.x-push.selected.x,displaced.z-push.selected.z)
       measure=kind+' · '+(distance*1000).toFixed(0)+' mm'
       scene?.update(withPiece(doc,displaced),undefined,undefined,more)
      }else{
       const value=joint==='slide'?f.center[2]-study.body.center[2]:f.angle
       pose={id,kind:joint!,value}
       measure=joint==='slide'?(value*1000).toFixed(1)+' mm':(value*180/Math.PI).toFixed(1)+'°'
       scene?.update(doc,undefined,pose,more)
      }
      status=measure+' · '+(more?'Simulating':contact)
      if(more)animation=requestAnimationFrame(frame)
      else {running=false;proposal=end}
    }
    animation=requestAnimationFrame(frame)
   }catch(e){if(!stale()){stop();scene?.update(doc);error=(e as Error).message}}
 }
 function applyPosition(){
   const p=proposal
   if(!p||!part||running||draft||selected!==p.id||result?.revision!==revision)return
   const key=p.x!==part.x?'x':'z'
   attempt(()=>inputs.apply(inputs.propose({[p.id+'.'+key]:p[key]})))
 }
 function keys(e:KeyboardEvent){
  if(!canvas?.clientWidth||document.querySelector('dialog[open]'))return
  if(e.key==='Escape'){scene?.abort();cancel();drawer=false}
  if(dragging||turning)return
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)){
   if(e.key.toLowerCase()==='r'&&tab==='Design'&&!e.repeat)rotate(e.shiftKey?-90:90)
   if(e.key.toLowerCase()==='d'&&part&&!busyEdit&&tab==='Design'&&!e.repeat)attempt(()=>arrange(duplicate(doc,part!,e.shiftKey)))
   if(e.key==='+'||e.key==='=')scene?.zoom(1.25)
   if(e.key==='-')scene?.zoom(.8)
   if(e.key==='0')changeView(view)
  }
  if(e.ctrlKey||e.metaKey){
   if(e.key.toLowerCase()==='s'){e.preventDefault();save()}
   if(e.key.toLowerCase()==='k'){e.preventDefault();panel('Apps')}
   if(e.key.toLowerCase()==='z'&&!(e.target instanceof HTMLInputElement)){e.preventDefault();step(e.shiftKey?1:-1)}
  }
  if(preview&&valid&&e.key==='Enter'&&e.target===canvas)place()
 }
 onMount(()=>{
   bind()
   scene=viewport(canvas,{physics:()=>tab==='Physics',cameraChanged:()=>cameraTick++,select:id=>tab==='Physics'?pickTarget(id):select(id),move,begin,drop,tool:()=>tool,magnify:v=>percent=v,
     thumbnail:(kind,url)=>images[providerId+'/'+kind]=url,
     fail:()=>error='Room renderer unavailable. Reopen the add-in.'})
   scene.update(doc)
   host.dirty(()=>doc!==saved||!!draft||!!preview)
   host.visible(v=>{awake=v;scene?.visible(v);if(!v){opening++;scanning=measuring=undefined;resetStudy()}else void loadShelf()})
   const protect=(e:BeforeUnloadEvent)=>{if(doc!==saved||draft){e.preventDefault();e.returnValue=true}}
   window.addEventListener('beforeunload',protect,{signal:host.signal})
   const unregister=host.catalog.register({id:providerId,items,configure:async i=>(await import('./configure')).configure(make(i.id as Kind,0,0),p=>insert(p.kind,p)),thumbnail:i=>images[providerId+'/'+i.id],preview:i=>insert(i.id as Kind),cancel,drag})
   entries=host.catalog.search()
   return ()=>{awake=false;removeLocal?.();unregister();stop();scene?.dispose()}
 })
</script>
<svelte:window onkeydown={keys}/>
{#snippet field(f:Field)}
 {const v=$derived(draft?.changes[f.id]??read(doc,f.id))}
 <label class="parameter">{f.label}
  {#if f.type==='choice'}
    <select disabled={!!preview} data-field={f.id} value={String(v)} onchange={e=>edit(f.id,e.currentTarget.value)}>
     {#each f.choices??[] as choice}<option>{choice}</option>{/each}
    </select>
  {:else if f.type==='boolean'}
    <input disabled={!!preview} data-field={f.id} type="checkbox" checked={!!v} onchange={e=>edit(f.id,e.currentTarget.checked)}/>
  {:else}
    <span><input disabled={!!preview} data-field={f.id} type="number" min={f.min} max={f.max} step={f.step} value={Number(v)} oninput={e=>edit(f.id,e.currentTarget.valueAsNumber)}/><small>{f.unit}</small></span>
  {/if}
 </label>
{/snippet}
<div class={['interior',{night}]}>
 {#if scanning}
  {#await import('./Scan.svelte')}
   <span role="status">Loading scanner…</span>
  {:then module}
   <module.default studio={host} {doc} item={positioning?focus:undefined} arrange={positionScan} accept={acceptScan} close={()=>scanning=undefined}/>
  {:catch}
   <button onclick={()=>scanning=undefined}>Scanner unavailable · Return to manual editing</button>
  {/await}
 {/if}
 {#if measuring}
  {#await import('./Ruler.svelte')}
   <span role="status">Loading camera ruler…</span>
  {:then module}
   <module.default {doc} tracker={host.tracker} camera={host.camera} title={part?targetName:'Living room'}
    targets={params.filter(f=>f.target===measuring?.target&&measurable(f))}
    reference={params.find(f=>f.id==='room.referenceMm')!}
    current={id=>Number(read(doc,id))} accept={acceptReading} close={()=>measuring=undefined}/>
  {:catch}
   <button onclick={()=>measuring=undefined}>Ruler unavailable · Return to manual editing</button>
  {/await}
 {/if}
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
    <button class="scanEntry" aria-label="Scan room" disabled={busyEdit} onclick={()=>openScan()}><Icon name="camera"/><span>Scan room</span></button>
    <div class="pills">
     {#each ['Room','Lens','Plan','Front'] as mode}<button title={mode==='Lens'?'Perspective view':mode} aria-pressed={view===mode} onclick={()=>changeView(mode)}>{mode}</button>{/each}
    </div>
    <button class="bulb" aria-label="Toggle lighting" onclick={()=>{night=!night;scene?.lighting(night)}}><Icon name={night?'moon':'sun'}/><span>{night?'Evening':'Daylight'}</span></button>
   </div>
   <canvas aria-label="Interactive room" bind:this={canvas} tabindex="0" class={{placing:!!preview,pan:tool==='Pan'}}></canvas>
   {#if planGuide&&tab!=='Physics'}
    <svg class="guide" aria-hidden="true">
     {#if doc.room.openings}<path class="swingArc" d={planGuide.arc}/>{/if}
     <path class="sizeLine" d={planGuide.lines}/>
    </svg>
    <button class="planSize" disabled={!!draft} title="Edit room width" aria-label="Edit room width"
     style:left={planGuide.cx+'px'} style:top={planGuide.bottom+'px'} onclick={()=>inputs.locate('room.width')}>{doc.room.width} m</button>
    <button class="planSize depth" disabled={!!draft} title="Edit room depth" aria-label="Edit room depth"
     style:left={planGuide.right+'px'} style:top={planGuide.cy+'px'} onclick={()=>inputs.locate('room.depth')}>{doc.room.depth} m</button>
   {/if}
   {#if outline&&focus}
    <svg class="guide" aria-hidden="true">
     <polygon points={outline.points} class={valid?'allowed':'conflict'}/>
     {#if !dragging&&tab==='Design'}
      <line x1={outline.center.x} y1={outline.center.y} x2={outline.handle.x} y2={outline.handle.y}/>
     {/if}
    </svg>
    {#if !dragging&&tab==='Design'}
     <button class="turnHandle" style:left={outline.handle.x+'px'} style:top={outline.handle.y+'px'}
       aria-label={'Rotate '+focus.kind} title="Drag to rotate · Tap for 90° · Shift for free rotation"
       onpointerdown={turnStart} onpointermove={turnMove} onpointerup={e=>turnEnd(e)}
       onpointercancel={e=>turnEnd(e,true)} onlostpointercapture={e=>turnEnd(e,true)}
       onclick={e=>{if(!e.detail)rotate(90)}}><Icon name="rotate" size={21}/></button>
    {/if}
   {/if}
   {#if tab==='Physics'&&status}
    <div class="dropHint simHint">{targetName} · {status}</div>
   {:else if turning}
    <div class={['dropHint',{blocked:!valid}]} role="status">{focus?.rotation}° {warning?' · '+warning:''}</div>
   {:else if dragging}
    <div class={['dropHint',{blocked:!valid}]} role="status">
     {preview?valid?preview.kind+' · '+preview.x.toFixed(2)+' × '+preview.z.toFixed(2)+' m':'Blocked · Find clear floor':'Drag onto the floor'}
    </div>
   {:else if preview}
    <div class="placingBar">
     <span>{valid?preview.kind+(preview.link?' · linked':''):'Blocked by '+warning} · {preview.rotation}° · {precision(preview.x)} × {precision(preview.z)} m {impact}</span>
     {#if host.tracker&&navigator.xr}<button onclick={()=>openScan(true)}>AR</button>{/if}
     <button aria-label="Turn preview"  onclick={()=>rotate(90)}><Icon name="rotate"/></button>
     {#if !valid}<button onclick={findSpace}>Find space</button>{/if}
     <button aria-label="Left" onclick={()=>move(preview!.x-.05,preview!.z)}>←</button>
     <button aria-label="Back" onclick={()=>move(preview!.x,preview!.z-.05)}>↑</button>
     <button aria-label="Near" onclick={()=>move(preview!.x,preview!.z+.05)}>↓</button>
     <button aria-label="Right" onclick={()=>move(preview!.x+.05,preview!.z)}>→</button>
     <button onclick={cancel}>Cancel</button><button class="primaryKM" disabled={!valid} onclick={()=>place()}>{previewChange?'Confirm swap':'Place'}</button>
    </div>
   {/if}
   <div class="zoom" role="group" aria-label="Room navigation">
    {#each tools as t}
     <button title={t==='Move'?'Move furniture or orbit on empty space':t} aria-label={t+' tool'}
      aria-pressed={tool===t} disabled={((view!=='Room'&&view!=='Lens')||!!preview)&&t==='Orbit'}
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
    <div class="footnote">{tab==='Physics'&&tool==='Move'?'Select a component to test · Drag empty space to orbit':tool==='Pan'?'Drag to pan':tool==='Orbit'?'Drag to orbit':view!=='Room'&&view!=='Lens'?'Drag furniture or pan on empty space':'Drag furniture to move · Drag empty space to orbit'} · Scroll or pinch to zoom</div>
   {/if}
   {#if tab!=='Physics'&&!preview&&!dragging&&!drawer}<div class="touchHint">Drag a piece into the room · Pinch to zoom</div>{/if}
   {#if error}<div role="alert"><button class="issue" onclick={()=>error=''}>{error} ×</button></div>{/if}
  </div>
  <div class={['inspector',{drawer}]}>
   <div class="sections">
    {#each ['Design','Physics','Budget'] as t}<button aria-pressed={tab===t} onclick={()=>setTab(t)}>{t}</button>{/each}
    <button class="collapse" aria-label={drawer?'Collapse tools':'Expand tools'} onclick={()=>drawer=!drawer} aria-expanded={drawer}><Icon name={drawer?'down':'up'}/></button>
   </div>
   <div class="options" bind:this={side}>
    {#if tab==='Design'}
     <div class="eyebrow"><Icon name="layers" size={16}/> Scene <small>{doc.parts.length} objects</small>
      <button class="newRoom" disabled={busyEdit} aria-expanded={manualMenu} onclick={()=>manualMenu=!manualMenu}>New room</button>
     </div>
     {#if manualMenu}
      <div class="manualMenu">
       <button class="wide primaryKM" aria-label="Scan new room" onclick={()=>openScan()}><Icon name="camera"/> Scan room</button>
       <b>Manual room</b>
       <p>Start empty or measure this layout. Both keep your rates and budget. Undo restores the previous layout.</p>
       <button class="wide primaryKM" onclick={()=>manual(true)}>Start empty room</button>
       <button class="wide" onclick={()=>manual(false)}>Measure current room</button>
      </div>
     {/if}
     <div class="sceneList">
      <button aria-pressed={!part} onclick={()=>select('room')}><Icon name="room"/>Living room <small>{precision(doc.room.width*doc.room.depth)} m²</small></button>
      {#each doc.parts as item,i}
       <button aria-pressed={selected===item.id} onclick={()=>select(item.id)}>{#if images[providerId+'/'+item.kind]}<img alt="" src={images[providerId+'/'+item.kind]}/>{/if}{item.kind} {i+1}<small>{item.link?'Linked · ':''}{item.existing?'Existing · ':''}{item.finish}</small></button>
      {/each}
     </div>
     <div class="eyebrow">{part?.kind??'Room'} properties
      {#if part}<small>{part.existing?'Existing':money(total.allocation.get(part.id)??0)}</small>{/if}
     </div>
     <button class="wide" disabled={busyEdit||!!measuring} onclick={openRuler}><Icon name="camera"/>Camera ruler</button>
     {#if !part}
      <p>Rectangular room · {precision(areas.floor)} m² floor · {precision(areas.wall)} m² paintable wall</p>
     {/if}
     {#if part}
      <div class="controlrow">
       <button aria-label="Rotate left" disabled={!!draft||running} onclick={()=>rotate(-90)}>−90°</button>
       <button aria-label="Reset rotation" disabled={!!draft||running} onclick={()=>rotate(-(focus?.rotation??0))}>Reset</button>
       <button aria-label="Rotate right" disabled={!!draft||running} onclick={()=>rotate(90)}>+90°</button>
      </div>
      <div class="controlrow">
       <button disabled={busyEdit} onclick={()=>arrange(part!)}>Move</button>
       <button disabled={busyEdit} title="New independent copy (D)" onclick={()=>attempt(()=>arrange(duplicate(doc,part!)))}>Duplicate</button>
       <button disabled={busyEdit} aria-expanded={replacing} onclick={()=>replacing=!replacing}>Replace</button>
      </div>
      {#if replacing}
       <div class="choices">
        {#each items.filter(i=>i.id!==part?.kind) as item}
         <button disabled={busyEdit} onclick={()=>swap(item.id as Kind)} aria-label={'Replace with '+item.name}>
          <img alt="" src={images[providerId+'/'+item.id]}/>{item.name}
         </button>
        {/each}
       </div>
      {/if}
      {#if host.tracker&&navigator.xr}
       <button class="wide" disabled={busyEdit} onclick={()=>openScan(true)}>Position in AR</button>
      {/if}
      {#if part.kind!=='Object'}
       <div class="controlrow">
        <button disabled={busyEdit} title="Shift+D" onclick={()=>attempt(()=>arrange(duplicate(doc,part!,true)))}>Linked copy</button>
        {#if part.link}<button disabled={busyEdit} onclick={()=>transact(d=>unlink(d,selected))}>Unlink</button>{/if}
       </div>
       {#if part.link}
        <p>{doc.parts.filter(p=>p.link===part?.link).length} linked · Shared size and finish. Independent placement and physics.</p>
       {:else}<small>Linked copies share size and finish in this room.</small>{/if}
       <button class="wide" disabled={busyEdit} onclick={()=>loadShelf(part)}>Save to my components</button>
       <button class="wide" aria-expanded={manage} onclick={()=>manage=!manage}>Links and presets{part.definition?' · v'+part.definition.version:''}</button>
       {#if manage}
        {#key part}
         {#await import('./Groups.svelte')}
          <p role="status">Loading…</p>
         {:then groups}
          <groups.default {doc} {part} {shelf} {select} {transact} busy={busyEdit} changed={()=>host.changed()}/>
         {:catch}<p role="alert">Could not load presets. Close and retry.</p>{/await}
        {/key}
       {/if}
      {/if}
      <details class="alignBox"><summary>Align to wall or centre</summary>
       <div class="choices">{#each sides as direction}
        <button disabled={busyEdit} onclick={()=>arrange(align(doc,part!,direction))}>{direction}</button>
       {/each}</div>
      </details>
      {@render field(params.find(f=>f.id==='snapAngle')!)}
     {/if}
     {#each params.filter(f=>f.target===selected&&f.path[1]!=='Simulation'&&
       ((draft?.changes['room.openings']??doc.room.openings)||!['Door','Window'].includes(f.path[2]))&&
       (f.id!=='room.useColours'||doc.room.wallTone)).sort((a,b)=>Number(/\.(source|uncertainty)$/.test(a.id))-Number(/\.(source|uncertainty)$/.test(b.id))) as f (f.id)}
      {#if f.id.endsWith('.source')}<div class="eyebrow">Measurement record</div>
       {#if (part??doc.room).observations}<p>Source and uncertainty below apply only to dimensions without a scan or ruler reading.</p>{/if}
      {/if}
      {#if f.id==='room.doorWidth'}<div class="eyebrow">Back wall · Door</div>{/if}
      {#if f.id==='room.windowWidth'}<div class="eyebrow">Left wall · Window</div>{/if}
      {@render field(f)}
      {const record=$derived((part??doc.room).observations?.[f.id.split('.')[1]])}
      {#if record}<small>{record.source} · Approximate · {#if record.referenceM>0}{Math.round(record.referenceM*1000)} mm reference ·{/if} {new Date(record.at).toLocaleDateString()} · Uncertainty unknown</small>{/if}
     {/each}
     {#if part}
      <p>Nearest clearance · {precision(margins*1000)} mm to {clearance(doc,part).label}</p>
      <div class="controlrow">
       <button disabled={busyEdit} onclick={()=>transact(d=>{unlink(d,selected);d.parts=d.parts.filter(i=>i.id!==selected)})}>Remove</button>
      </div>
      <button class="wide" disabled={!!draft||!!preview} onclick={()=>setTab('Physics')}>Test {part.kind.toLowerCase()} physics →</button>
     {/if}
    {:else if tab==='Physics'}
     <div class="eyebrow">Selected component</div>
     <button class="targetCard" aria-expanded={picking} disabled={!!draft} onclick={()=>picking=!picking}>
      {#if part&&images[providerId+'/'+part.kind]}<img src={images[providerId+'/'+part.kind]} alt=""/>{:else}<Icon name="room"/>{/if}
      <span><b>{targetName}</b><small>{part?part.finish+(part.existing?' · Existing':' · Proposed'):'Back wall'}</small></span>
      <Icon name={picking?'up':'down'}/>
     </button>
     {#if picking}
      <div class="sceneList">
       {#each doc.parts as item,i}
        <button aria-pressed={item.id===selected} onclick={()=>pickTarget(item.id)}>{item.kind} {i+1}<small>{item.finish}</small></button>
       {/each}
       {#if doc.room.openings}<button aria-pressed={!part} onclick={()=>pickTarget('room')}>Room door</button>{/if}
      </div>
     {/if}
     {#if part}
      <div class="eyebrow">Push in plan direction</div>
      <div class="pushGrid">
       {#each directions as direction}
        <button disabled={running||!!draft} onclick={()=>test(direction)} aria-label={'Push '+direction.toLowerCase()}>
         <span aria-hidden="true">{{Left:'←',Right:'→',Back:'↑',Front:'↓'}[direction]}</span>{direction}
        </button>
       {/each}
      </div>
     {:else if doc.room.openings}
      <button class="wide primaryKM" disabled={running||!!draft} onclick={()=>test('entry')}>Test room door</button>
     {:else}
      <p>Select furniture to test. No room door is modelled.</p>
     {/if}
     {#if isCabinet}
      <div class="controlrow">
       <button disabled={running||!!draft} onclick={()=>test('hinge')}>Swing door</button>
       <button disabled={running||!!draft} onclick={()=>test('slide')}>Slide drawer</button>
      </div>
     {/if}
     {#if status}
      <div role="status" class="readout">{status}</div>
      <div class="controlrow">
       <button onclick={resetStudy}>{running?'Stop':'Reset pose'}</button>
       {#if proposal}<button class="primaryKM" onclick={applyPosition}>Apply position</button>{/if}
      </div>
     {/if}
     {#if result}<p>{result.engine} · {result.hz} Hz · {result.frames.length} frames</p>{/if}
     {#if part}
      <div class="eyebrow">Simulation settings</div>
      {#each params.filter(f=>f.path[1]==='Simulation'&&f.target===selected) as f (f.id)}
       {@render field(f)}
      {/each}
      <p>Illustrative mass and force. Push for 0.4 s with floor friction 0.45. Only {targetName} slides. Rotation stays fixed. Other components act as obstacles.</p>
      {#if studyGap}<p>{displaced?'Preview':'Nearest'} clearance · {precision(Math.max(0,studyGap.gap)*1000)} mm to {studyGap.label}</p>{/if}
     {:else}
      <p>Select furniture in the room or from the list above to test it.</p>
     {/if}
     {#if part&&!draft}
      {#await import('./Stability.svelte')}
       <p>Loading support estimate…</p>
      {:then stability}
       {#key part.id}
        <stability.default {part} travel={pose?.id===part.id&&pose.kind==='slide'?pose.value:0}/>
       {/key}
      {:catch}
       <p role="alert">Static estimate unavailable. Reopen Physics to retry.</p>
      {/await}
     {/if}
     <p>Box colliders exclude decorative details and fittings. Push playback keeps rotation fixed.</p>
    {:else}
     {#await import('./Budget.svelte')}
      <p>Loading estimate…</p>
     {:then budget}
      {#key revision}
       <budget.default {doc} {part} {params} {field} {revision} {applyRates} choose={edit} bind:rates draft={busyEdit} signal={host.signal}/>
      {/key}
     {:catch}
      <p role="alert">Budget unavailable. Reopen the panel to retry.</p>
     {/await}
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
