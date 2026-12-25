<script lang="ts">
 import {onDestroy} from 'svelte'
 import CameraPlacement from '../../sdk/ui/CameraPlacement.svelte'
 import type {Changes,Studio} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import {spec,type V} from './model'
 import {scene} from './solid'
 import TrackedRuns from './TrackedRuns.svelte'
 let {doc,revision,studio,set,isRun,leave}:{
  leave:()=>void
  doc:StudyDoc;revision:number;studio:Studio;set:(c:Changes)=>void;isRun:boolean
 }=$props()
 onDestroy(()=>leave())
 const ids=new Set(['straightLength','diameter','ductWidth','ductHeight','fromX','fromZ','toX','toZ','level',
   'hoodLength','hoodRise','hoodDepth','hoodTop','hoodTopDepth','inWidth','inDepth','outWidth','outDepth','axial'])
 const sizes=spec.sections.flatMap(s=>s.fields).filter(f=>ids.has(f.id))
 const fields=$derived(sizes.filter(f=>spec.visible!(f.id,doc.values)))
 const tracker=$derived(studio.tracker)
</script>
{#snippet tracked(fallback:(e:unknown)=>void)}
 {#key revision}<TrackedRuns v={doc.values as V} tracker={tracker!} {set} {fallback}/>{/key}
{/snippet}
<CameraPlacement appLink="/?app=kerfmesh.duct" camera={studio.camera} tracked={isRun&&tracker?tracked:undefined} model={()=>scene(doc)}
 {fields} value={id=>Number(doc.values[id])} edit={(id,n)=>set({[id]:n})}>
 {#if doc.values.task==='Duct run'}
  <button onclick={()=>set({task:'By length'})}>Enter a straight length</button>
 {:else if doc.values.task==='By length'}
  <button onclick={()=>set({task:'Duct run'})}>Show routed duct</button>
 {/if}
</CameraPlacement>
<style>
 button{min-height:42px;border:1px solid #c6c9ca;border-radius:9px;font:inherit;background:white;color:#222;cursor:pointer}
</style>
