<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {resetOutlet} from './air-fields'
 import {untrack} from 'svelte'
 import type {StudyDoc} from '../../sdk/studies'
 import type {Changes} from '../../sdk/studio'
 import {branchEdit,branchSlots,clearBranch,resizeEdit} from './network'
 import {drawing,type Site} from './site-plan'
 import {detour} from './detour'
 import {siteMesh} from './site-mesh'
 import SitePlan from './SitePlan.svelte'
 import Orbit from './Orbit.svelte'

 let {doc,base,route,apply,close}:{doc:StudyDoc;base:Site;route:boolean;apply:(changes:Changes)=>void;close:()=>void}=$props()
 const source=untrack(()=>doc),original=untrack(()=>base)
 const spans=original.parts.filter(l=>l.a[1]===l.b[1])
 const branches=original.branches
 const free=branchSlots.find(i=>!source.values['parent'+i])
 const round=original.p.round,rectangle=original.v.profile==='Rectangular sheet'
 const max=round?800:1600
 let mode=$state<'Branch'|'Size'>('Branch'),view=$state('Plan')
 let slot=$state(free??1),parent=$state(1),at=$state(0),length=$state(1)
 let width=$state(160),height=$state(160),kind=$state<'T'|'Y'>('T'),side=$state<'Left'|'Right'>('Right')
 let remove=$state(false),inherit=$state(false),error=$state('')
 const existing=$derived(branches.find(b=>b.id==='B'+slot))
 const selected=$derived(original.parts[parent-1])
 function select(index:number){
  parent=index;remove=false;inherit=false;error=''
  const l=original.parts[index-1]
  const right=l.b[0]>l.a[0]||l.b[2]<l.a[2]
  const space=l.b[0]===l.a[0]?original.v.width/2-l.a[0]:original.v.depth/2-l.a[2]
  side=right===(space>=0)?'Right':'Left'
  at=+((l.lengthM+l.taperM)/2).toFixed(3)
  width=mode==='Size'?l.p.width:Math.min(160,l.p.width)
  height=mode==='Size'?l.p.height:Math.min(160,l.p.height)
 }
 function load(i:number){
  slot=i
  const b=branches.find(l=>l.id==='B'+i)
  select(Number((b?.parent??spans[0].id).slice(1)))
  kind=b?.kind??'T';length=b?.lengthM??1
  if(b){at=b.at;side=b.side as 'Left'|'Right';width=b.p.width;height=b.p.height}
 }
 if(spans.length)untrack(()=>load(slot))
 function changeMode(next:'Branch'|'Size'){
  mode=next
  if(next==='Branch')load(slot)
  else select(parent)
 }
 function validReach(m:number,station:number){return m>=.1&&m<=30&&station>=.05&&station<=30}
 function edit(){
  if(mode==='Branch'&&remove)return {...clearBranch(slot),...resetOutlet(slot)}
  if(mode==='Size'&&inherit)return resizeEdit(parent,0,0)
  const h=rectangle?height:width
  if(![width,h].every(n=>Number.isFinite(n)&&n>=80&&n<=max))throw Error('Enter a size from 80 to '+max+' mm.')
  if(mode==='Size')return resizeEdit(parent,width,h)
  if(!validReach(length,at))throw Error('Check the start distance and branch length in metres.')
  return branchEdit(slot,parent,kind,side,at,length,width,h)
 }
 const preview=$derived.by(()=>{
  try{
   if(doc!==source)throw Error('Drawing changed. Cancel and reopen to review the latest plan.')
   const changes=route?detour(original,source):edit()
   const site=drawing({...source,values:{...source.values,...changes}})
   const problem=site.issues[0]
   return {site,changes,problem}
  }catch(e){return {problem:(e as Error).message}}
 })
 const plan=$derived(preview.site??original)
 const added=$derived(plan.parts.slice(original.parts.length))
 const unchanged=$derived(!route&&mode==='Size'&&plan.parts[parent-1]?.p.label===selected?.p.label&&!inherit)
 function confirm(){
  if(!preview.changes||preview.problem)return
  try{apply(preview.changes);close()}catch(e){error=(e as Error).message}
 }
</script>
<div role="region" aria-label="Route preview" class="editor">
 {#if !route}
  <div class="pair">
   <button aria-pressed={mode==='Branch'} onclick={()=>changeMode('Branch')}>T / Y branch</button>
   <button aria-pressed={mode==='Size'} onclick={()=>changeMode('Size')}>Change size</button>
  </div>
  {#if mode==='Branch'&&branches.length}
   <div class="slots">
    {#each branches as b}
     <button aria-pressed={b.id==='B'+slot} onclick={()=>load(Number(b.id.slice(1)))}>{b.id} · {b.kind}</button>
    {/each}
    {#if free}<button aria-pressed={slot===free} onclick={()=>load(free!)}>+ New</button>{/if}
   </div>
  {/if}
  <select aria-label="Main span" value={parent} onchange={e=>select(+e.currentTarget.value)}>
   {#each spans as l}
    <option value={Number(l.id.slice(1))}>{l.id} · {source.values['way'+l.id.slice(1)]} · {+l.lengthM.toFixed(3)} m · {l.p.label}</option>
   {/each}
  </select>
  {#if mode==='Branch'&&!remove}
   <div class="pair">
    <div class="pair compact">
     {#each ['T','Y'] as k}
      <button aria-pressed={kind===k} onclick={()=>kind=k as 'T'|'Y'}>{k} {k==='T'?'90°':'45°'}</button>
     {/each}
    </div>
    <div class="pair compact">
     {#each ['Left','Right'] as d}
      <button aria-pressed={side===d} onclick={()=>side=d as 'Left'|'Right'}>{d}</button>
     {/each}
    </div>
   </div>
   <div class="pair">
    <div class="numeric">From start
     <Quantity name="From start" unit="m" bind:value={at}>
      <input aria-label="From start (m)" type="text" role="spinbutton" inputmode="decimal" min=".05" max="30" step="any"/>
     </Quantity>
    </div>
    <div class="numeric">Branch length
     <Quantity name="Branch length" unit="m" bind:value={length}>
      <input aria-label="Branch length (m)" type="text" role="spinbutton" inputmode="decimal" min=".1" max="30" step="any"/>
     </Quantity>
    </div>
   </div>
  {/if}
  {#if !remove&&!inherit}
   <div class="pair">
    <div class="numeric">{round?'Diameter':'Width'}
     <Quantity name={round?'Diameter':'Width'} unit="mm" bind:value={width}>
      <input aria-label={(round?'Diameter':'Width')+' (mm)'} type="text" role="spinbutton" inputmode="decimal" min="80" {max} step="any"/>
     </Quantity>
    </div>
    {#if rectangle}
     <div class="numeric">Height
      <Quantity name="Height" unit="mm" bind:value={height}>
       <input aria-label="Height (mm)" type="text" role="spinbutton" inputmode="decimal" min="80" max="1600" step="any"/>
      </Quantity>
     </div>
    {:else}
     <small>{mode==='Branch'?'B'+slot+' · looking along the span.':'Applies from '+selected.id+' to the next size change.'}</small>
    {/if}
   </div>
  {/if}
  {#if mode==='Size'}
   <small>Allow 300 mm at the start for a transition. Later spans inherit this size until the next change.</small>
   {#if source.values['size'+parent]||source.values['high'+parent]}
    <button aria-pressed={inherit} onclick={()=>inherit=!inherit}>Inherit previous size</button>
   {/if}
  {:else if existing}
   <button aria-pressed={remove} onclick={()=>remove=!remove}>Remove {existing.id}{source.values['hoodOn'+slot]==='On'?' and hood':''}</button>
  {/if}
 {/if}
 <div class="row"><strong>Preview</strong>
  {#each ['Plan','3D'] as name}
   <button aria-pressed={view===name} onclick={()=>view=name}>{name}</button>
  {/each}
 </div>
 {#if view==='Plan'}
  <SitePlan s={plan} placing={false} apply={()=>{}} select={()=>{}} add={()=>{}}/>
 {:else}
  <Orbit {doc} geometry={siteMesh(plan)}/>
 {/if}
 {#if error||preview.problem}
  <p role="alert">{error||preview.problem}</p>
 {:else if route}
  <p role="status">{added.map(l=>preview.changes?.['way'+l.id.slice(1)]+' '+(+l.lengthM.toFixed(3))+' m').join(' → ')}</p>
 {:else if unchanged}
  <small>Enter a different size to preview a transition.</small>
 {:else}
  <p role="status">{plan.branches.length} {plan.branches.length===1?'branch':'branches'} · {+plan.length.toFixed(3)} m total · {plan.tip.label} at end</p>
 {/if}
 <div class="pair">
  <button onclick={close}>Cancel</button>
  <button class="apply" disabled={!!preview.problem||unchanged} onclick={confirm}>{route?'Apply route':mode==='Size'?'Apply size':remove?'Confirm removal':existing?'Update branch':'Add branch'}</button>
 </div>
</div>
<style>
 .editor{display:grid;gap:9px;grid-template-columns:minmax(0,1fr);min-width:0;color:#182123;font:14px/1.4 system-ui}
 .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:end}
 .compact{gap:3px}.compact button{padding:2px;font-size:13px}
 .slots,.row{display:flex;gap:5px;flex-wrap:wrap;align-items:center}
 .row strong{margin-right:auto}
 input,button,select{background:white;color:inherit;border:1px solid #becacb;box-sizing:border-box;font:inherit;min-width:0;min-height:44px;border-radius:8px;padding:6px 9px}
 button{font-weight:600;cursor:pointer}button[aria-pressed=true],.apply{background:#182123;color:white;border-color:#182123}
 button:disabled{opacity:.46;cursor:default}.numeric,small{color:#415156;font-size:13px;min-width:0}small{align-self:center;letter-spacing:normal;font-family:system-ui}
 input,select{width:100%;height:44px;font-size:16px}input{margin-top:4px}
 p{margin:0;background:#edf6f3;padding:9px;border-radius:8px}p[role=alert]{background:#fff1da;color:#783d0d}
</style>
