<script lang="ts">
 import {requestSave,type Studio} from '../../sdk/studio'
 import {adopt,linkMatches,matches,members,reviewPreset} from './groups'
 import type {Item,Design} from './design'
 import type {Saved,Shelf} from './shelf'
 import {money} from './format'
 import {onDestroy} from 'svelte'
 let {host,doc,part,shelf,resolve,busy,select,transact,changed}:{
  host:Studio;doc:Design;part:Item;shelf?:Shelf;resolve:(id:string,signal:AbortSignal)=>Promise<Saved|undefined>;busy:boolean;select:(id:string)=>void
  transact:(fn:(d:Design)=>void)=>void;changed:()=>void
 }=$props()
 let message=$state(''),latest=$state.raw<Saved>(),price=$state<number|null>()
 const group=$derived(members(doc,part))
 const count=$derived(doc.parts.filter(i=>!i.link&&matches(part,i)).length)
 function act(action:()=>void){
  message=''
  try{action()}catch(e){message=(e as Error).message}
 }
 let controller:AbortController|undefined
 let checking=$state(false)
 onDestroy(()=>controller?.abort())
 async function check(){
  controller?.abort()
  const ctl=controller=new AbortController()
  checking=true;message=''
  try{
  latest=undefined;price=undefined
  const found=shelf?await resolve(part.definition!.id,ctl.signal):undefined
  if(ctl.signal.aborted)return
  changed()
  if(!found){message='Preset unavailable on this device. The room keeps its saved copy.';return}
  latest=found
  if(found.version===part.definition?.version){message='Pinned to the current version.';return}
  price=reviewPreset(doc,part.id,found)
  }catch(e){if(!ctl.signal.aborted)message=(e as Error).message}
  finally{if(!ctl.signal.aborted)checking=false}
 }
 function update(){
  if(!shelf||!latest)return
  const checked=latest
  shelf.refresh()
  if(!shelf.items.some(i=>i.id===checked.id&&i.version===checked.version&&JSON.stringify(i.recipe)===JSON.stringify(checked.recipe)))
    throw Error('Preset changed. Check again.')
  transact(d=>adopt(d,part.id,checked))
 }
 function revise(){
  if(!shelf||!confirm('Save a new preset version for future placements? Rooms keep their pinned versions.'))return
  shelf.revise(part)
  void check()
 }
</script>
{#if group.length>1}
 <div class="choices" aria-label="Linked pieces">
  {#each group as i}
   <button disabled={busy} aria-pressed={i.id===part.id} onclick={()=>select(i.id)}>{i.kind} {doc.parts.indexOf(i)+1}</button>
  {/each}
 </div>
{/if}
{#if count}
 <button class="wide" disabled={busy} onclick={()=>act(()=>transact(d=>linkMatches(d,part.id)))}>Link {count} matching {count===1?'piece':'pieces'}</button>
 <small>Same size, finish and preset. Existing sets stay separate.</small>
{/if}
{#if part.definition}
 <p>Saved preset · v{part.definition.version} · {part.definition.id.slice(0,8)}</p>
 <button class="wide" disabled={busy||checking} onclick={()=>void check()}>{checking?'Checking…':'Check for update'}</button>
 {#if latest?.version===part.definition.version}
  <button class="wide" disabled={busy} onclick={()=>requestSave(host,()=>act(revise))}>Save new preset version</button>
 {:else if latest}
  <p>v{latest.version} · {latest.recipe.finish} · {latest.recipe.width} × {latest.recipe.depth} × {latest.recipe.height} m</p>
  {#if price!==undefined}
   <p>Room estimate {money(price)}. Updates size and finish. Keeps placement and physics.</p>
   <button class="wide primaryKM" disabled={busy} onclick={()=>act(update)}>Apply to {group.length} {group.length===1?'piece':'pieces'}</button>
  {/if}
 {/if}
 {#if message}<p role="status">{message}</p>{/if}
{/if}
{#if !part.definition&&!count&&group.length===1}<p>No matching pieces. Duplicate this piece to create an independent match or use Linked copy.</p>{/if}
<style>
 .choices button[aria-pressed=true]{background:#252525;color:white}
</style>
