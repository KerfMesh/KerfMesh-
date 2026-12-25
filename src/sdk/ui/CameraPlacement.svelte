<script lang="ts">
 import {onMount,type Snippet} from 'svelte'
 import {placementMode,mayFallback,type CameraProvider} from '../capture'
 import {supported} from '../depth'
 import type {Field} from '../studio'
 import type {Vec} from '../spatial'
 import NormalCamera from './NormalCamera.svelte'
 let {camera,tracked,appLink,model,fields,value,edit,children,autoStart=true}:{
  appLink:string;autoStart?:boolean
  camera?:CameraProvider;tracked?:Snippet<[(error:unknown)=>void]>
  model:()=>{data:Float32Array;center:Vec;radius:number;label:string}
  fields:Field[];value:(id:string)=>number;edit:(id:string,n:number)=>void;children?:Snippet
 }=$props()
 let mode=$state<'manual'|'tracked'>(),denied=$state(false)
 function fallback(error:unknown){
  if(mayFallback(error))mode='manual'
  else denied=true
 }
 onMount(()=>{
  let active=true
  void placementMode(!!tracked,supported).then(next=>{if(active)mode=next})
  return ()=>{active=false}
 })
</script>
{#if !mode}
 <p role="status">Checking AR support…</p>
{:else if mode==='tracked'&&tracked}
 {@render tracked(fallback)}
 {#if denied}<p role="status">AR access stopped. Check permissions or choose the normal camera.</p>{/if}
 <button class="alternative" onclick={()=>mode='manual'}>Use normal camera</button>
{:else}
 <NormalCamera {appLink} {autoStart} {camera} {model} {fields} {value} {edit}>
  {@render children?.()}
 </NormalCamera>
{/if}
<style>
 .alternative{border:1px solid #a9acaf;min-height:42px;margin:8px 0;padding:8px 14px;border-radius:9px;background:white;color:#222;cursor:pointer}
</style>
