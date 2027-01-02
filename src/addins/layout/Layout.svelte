<script lang="ts">
 import {onMount,untrack} from 'svelte'
 import {DocumentService} from '../../sdk/documents'
 import {sheetAdapter,billOfMaterials,type Sheet,type Occurrence} from '../../sdk/sheet'
 import {records} from '../../sdk/ui/records'
 import {Placement} from '../../sdk/placement'
 import {requestSave,type Studio} from '../../sdk/studio'
 import {providers} from './catalog'
 import Board from './Board.svelte'
 let {studio,initial}:{studio:Studio;initial?:Sheet}=$props()
 let planar=$state<ReturnType<typeof Board>>(),spatial=$state<ReturnType<typeof Board>>()
 const host=untrack(()=>studio)
 const adapter=new DocumentService().register(sheetAdapter)
 const owner=adapter.create(untrack(()=>initial)??{id:crypto.randomUUID(),version:1,units:'m',width:6,height:4,radius:0,holes:[],items:[]})
 const writer=owner.attach(true),plan=owner.attach(),iso=owner.attach()
 let snapshot=$state.raw(writer.snapshot()),mode=$state('Split'),error=$state(''),ghost=$state.raw<Occurrence>()
 let last=0,active=true,selected=$state('')
 const tool=new Placement(()=>active&&!host.signal.aborted,p=>{
  writer.commit(snapshot.revision,[{kind:'place',item:p}])
  host.catalog.placed(p.provider,p.definition.id)
 })
 function refresh(){ghost=tool.preview;error=''}
 function guard(fn:()=>void){try{fn();refresh()}catch(e){error=(e as Error).message}}
 function move(x:number,y:number){guard(()=>tool.move({x,y},.01,ghost?.angle))}
 function step(dir:1|-1){guard(()=>{tool.cancel();writer.step(snapshot.revision,dir)})}
 function encode(){return JSON.stringify({application:'kerfmesh.layout',version:1,id:snapshot.value.id,sheet:snapshot.value})}
 async function exportPlan(){
  try{
   const {layoutSVG}=await import('./drawing')
   if(host.signal.aborted||!active||ghost)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([layoutSVG(snapshot.value)],{type:'image/svg+xml'}))
   a.download='Layout.svg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }catch{error='Plan export unavailable.'}
 }
 function save(){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([encode()],{type:'application/json'}));a.download='Layout.kmlayout'
  a.click();last=snapshot.revision;setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 function keys(e:KeyboardEvent){
  if(!active||!ghost||document.querySelector('dialog[open]')||e.altKey||e.metaKey||e.ctrlKey)return
  if(e.key==='Escape')guard(()=>tool.cancel())
  else if(e.key.startsWith('Arrow')){
   e.preventDefault()
   const d=e.shiftKey?.1:.01
   move(ghost.x+(e.key==='ArrowRight'?d:e.key==='ArrowLeft'?-d:0),ghost.y+(e.key==='ArrowUp'?d:e.key==='ArrowDown'?-d:0))
  }
 }
 onMount(()=>{
  host.visible(on=>active=on)
  host.dirty(()=>last!==snapshot.revision||!!ghost)
  host.recovery?.bind(snapshot.value.id,encode)
  writer.subscribe(()=>{snapshot=writer.snapshot();host.recovery?.changed();host.changed()})
  for(const p of providers(tool,refresh,(x,y)=>active?planar?.locate(x,y)??spatial?.locate(x,y):undefined))host.catalog.register(p)
  host.bind({document:snapshot.value.id,revision:()=>snapshot.revision,
   fields:()=>snapshot.value.items.map((p,i)=>({id:p.id,target:p.id,path:['Layout',p.definition.name+' '+(i+1)],label:'Size',unit:'mm',type:'number',min:5,max:1200})),
   read:id=>snapshot.value.items.find(p=>p.id===id)!.size*1000,
   validate:changes=>{
    const copy=structuredClone(snapshot.value)
    for(const [id,v] of Object.entries(changes))sheetAdapter.apply(copy,{kind:'resize',id,size:Number(v)/1000})
    sheetAdapter.validate(copy)
   },
   commit:v=>writer.commit(snapshot.revision,Object.entries(v).map(([id,n])=>({kind:'resize',id,size:Number(n)/1000}))),
   undo:()=>step(-1),redo:()=>step(1),locate:id=>{mode='Plan';selected=id}})
  const ext=host.contributions!
  ext.tool({id:'split',label:'Show split view',run:()=>mode='Split'})
  for(const view of ['table','cards','tree'] as const)ext.panel({id:view,label:'Quantity '+view,mount(root){
   const render=()=>root.replaceChildren(records(view,billOfMaterials(writer.snapshot().value).map(p=>[p.name,p.size*1000+' mm','v'+p.version,'× '+p.count])))
   render();return writer.subscribe(render)
  }})
  return ()=>{active=false;writer.release();plan.release();iso.release();owner.close();adapter.unregister()}
 })
</script>
<svelte:window onkeydown={keys}/>
<div class="lab">
 <header data-km-toolbar><button aria-label="Apps and add-ins" onclick={()=>host.open('Apps')}><i class="km-k3d" aria-hidden="true"></i> KerfMesh</button><b>Layout Lab</b>
 <button onclick={()=>host.open('Library')}>Library</button><button onclick={()=>host.open('Inputs')}>Inputs</button>
 <button onclick={()=>step(-1)}>Undo</button><button onclick={()=>step(1)}>Redo</button>
 <button onclick={()=>requestSave(host,save)} disabled={!!ghost}>Save</button><button onclick={()=>requestSave(host,exportPlan)} disabled={!!ghost}>Export SVG</button></header>
 <nav>{#each ['Plan','Axonometric','Split'] as tab}
  <button aria-pressed={mode===tab} onclick={()=>mode=tab}>{tab}</button>
 {/each}
 <span>{snapshot.value.items.length} placed · 6 × 4 m</span></nav>
 <div class="views">
  {#if mode!=='Axonometric'}<Board bind:this={planar} view={plan} {ghost} {move} {selected}/>{/if}
  {#if mode!=='Plan'}<Board bind:this={spatial} view={iso} {ghost} {move} {selected} iso/>{/if}
 </div>
 <footer>
 {#if ghost}
  <span>{ghost.definition.name} · {Math.round(ghost.x*1000)}, {Math.round(ghost.y*1000)} mm · {ghost.angle}°</span>
  <button onclick={()=>guard(()=>tool.move(ghost!,.01,(ghost!.angle+90)%360))}>Turn 90°</button>
  <button onclick={()=>guard(()=>tool.cancel())}>Cancel</button>
  <button class="place" onclick={()=>guard(()=>tool.confirm())}>Place</button>
 {:else}
  <span>{snapshot.value.items.length?'Use Apps → Workspace tools to view quantities.':'Drag from Library or choose a component and use the arrow keys. Confirm with Place.'}</span>
 {/if}
 {#if error}<span role="alert">{error}</span>{/if}
 </footer>
</div>
<style>
 .lab{height:100dvh;display:flex;flex-direction:column;color:#202528;background:#f5f5f3;font:14px system-ui}
 header,footer,nav{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:11px 16px}
 header,.place,button[aria-pressed=true]{background:#191b1d;color:white}
 button{border:1px solid #8886;border-radius:7px;padding:10px;color:inherit;font:inherit;background:transparent;cursor:pointer}
 button:hover{box-shadow:inset 0 0 0 1px currentColor}
 header{height:auto}nav{position:static;transform:none;box-shadow:none;max-width:none;border:0;white-space:normal;border-radius:0;background:white}
 b{margin-right:auto}span{padding:6px}nav span{margin-left:auto}
 .views{display:flex;flex:1;min-height:0;gap:10px;padding:0 16px}
 @media(max-width:760px){.views{flex-direction:column}button{padding:8px}header,footer,nav{padding:7px}}
</style>
