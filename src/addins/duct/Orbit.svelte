<script lang="ts">
 import {onMount} from 'svelte'
 import {orbit} from '../../sdk/spatial'
 import type {StudyDoc} from '../../sdk/studies'
 import {scene} from './solid'
 let {doc,geometry}:{doc:StudyDoc;geometry?:ReturnType<typeof scene>}=$props()
 const model=$derived(geometry??scene(doc))
 let canvas:HTMLCanvasElement
 let yaw=$state(.46),pitch=$state(.47),zoom=$state(1),message=$state('')
 let painter=$state.raw<ReturnType<typeof orbit>>()
 let drag:{x:number;y:number;id:number}|undefined
 function paint(){
  painter?.render(model.data,model.center,model.radius,yaw,pitch,zoom)
 }
 $effect(paint)
 function turn(x:number,y:number){
  yaw+=x;pitch=Math.max(-1.55,Math.min(1.55,pitch+y))
 }
 function reset(){yaw=.46;pitch=.47;zoom=1}
 onMount(()=>{
  const observer=new ResizeObserver(paint)
  function init(){
   try{painter=orbit(canvas);message='';observer.observe(canvas)}
   catch{message='3D drawing unavailable. The measured drawings remain available below.'}
  }
  function lost(e:Event){e.preventDefault();painter=undefined;message='Graphics paused. Waiting for recovery.'}
  init()
  canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',init)
  return ()=>{
   observer.disconnect();painter?.dispose()
   canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',init)
  }
 })
</script>
<div class="orbit">
 {#if message}<p role="status">{message}</p>{/if}
 <canvas bind:this={canvas} class={{hidden:!!message}} aria-label={'3D preview · '+model.label}
  onpointerdown={e=>{if(e.isPrimary){canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY}}}}
  onpointermove={e=>{
   if(drag?.id!==e.pointerId)return
   turn((drag.x-e.clientX)*.012,(e.clientY-drag.y)*.012)
   drag.x=e.clientX;drag.y=e.clientY
  }} onlostpointercapture={()=>drag=undefined}></canvas>
 {#if !message}
  <p>{model.label}. Drag to rotate.</p>
  <div class="tools">
   <button onclick={()=>turn(-.45,0)}>Left</button><button onclick={()=>turn(.45,0)}>Right</button>
   <button onclick={()=>pitch=1.53}>Top</button><button onclick={()=>pitch=-1.17}>Below</button>
   <button aria-label="Zoom out" onclick={()=>zoom=Math.max(.35,zoom/1.25)}>−</button>
   <button aria-label="Zoom in" onclick={()=>zoom=Math.min(3,zoom*1.25)}>+</button>
   <button onclick={reset}>Reset view</button>
  </div>
 {/if}
</div>
<style>
 .orbit{background:#f1f5f4;padding:12px;border-radius:9px;margin-top:12px;min-width:0}
 canvas{position:relative;inset:auto;width:100%;height:clamp(220px,38vh,450px);display:block;touch-action:none;cursor:grab;border-radius:7px;background:radial-gradient(ellipse at 51% 36%,#405053,#192429 80%)}
 canvas:active{cursor:grabbing}.hidden{display:none}
 p{font:13px/1.45 system-ui;color:#354446}.tools{display:flex;flex-wrap:wrap;gap:5px}
 button{font:inherit;cursor:pointer;border:1px solid #c9d0cf;border-radius:6px;background:white;padding:9px 12px;color:#243032;min-width:42px}
</style>
