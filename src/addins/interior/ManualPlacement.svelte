<script lang="ts">
 import {untrack} from 'svelte'
 import CameraPlacement from '../../sdk/ui/CameraPlacement.svelte'
 import type {Studio} from '../../sdk/studio'
 import {fits,read,type Design,type Item} from './design'
 import {cameraModel,cameraDraft} from './camera-model'
 import Tracked from './Tracked.svelte'
 let {studio,doc,item,place,close,autoStart=true}:{
  autoStart?:boolean
  studio:Studio;doc:Design;item?:Item;place?:(p:Item)=>void;close:()=>void
 }=$props()
 const draft=untrack(()=>cameraDraft(doc,item))
 const proposal=untrack(()=>studio.inputs?.propose({}))
 let current=$state.raw(untrack(()=>draft.model)),candidate=$state.raw(untrack(()=>draft.item))
 let problem=$state('')
 function edit(id:string,n:number){
  try{
   draft.edit(id,n);current=draft.model;candidate=draft.item;problem=''
  }catch(e){problem=(e as Error).message}
 }
 function accept(){
  try{
   if(candidate){
    if(!fits(doc,candidate))throw Error('Check dimensions and clearances. The item does not fit here.')
    place!(candidate)
   }else{
    if(!proposal||!studio.inputs)throw Error('Reopen the room to edit.')
    studio.inputs.apply({...proposal,changes:draft.changes});close()
   }
  }catch(e){problem=(e as Error).message}
 }
</script>
{#snippet tracked(fallback:(e:unknown)=>void)}
 <Tracked tracker={studio.tracker!} {doc} {item} {place} {fallback}/>
{/snippet}
<CameraPlacement appLink="/?app=kerfmesh.interior" camera={studio.camera} {autoStart} tracked={item&&studio.tracker?tracked:undefined}
 model={()=>cameraModel(current,candidate)} fields={draft.sizes} value={id=>Number(read(current,id))} {edit}>
 {#if candidate}
  <div>Set the centre from the left and back walls and enter the room rotation. Dragging only aligns the view.</div>
  {#if candidate.link}<div>Edit linked dimensions together in Design.</div>{/if}
 {:else}
  <div>Measure the outer room. Furniture and openings stay in place.</div>
 {/if}
 {#if problem}<div role="alert">{problem}</div>{/if}
 <button class="confirm" onclick={accept}>{candidate?'Review position':'Apply room dimensions'}</button>
</CameraPlacement>
<style>
 .confirm{width:100%;justify-content:center;border:none;border-radius:9px;min-height:44px;cursor:pointer;background:#1a1b1c;color:white}
 [role=alert]{color:#993100}
</style>
