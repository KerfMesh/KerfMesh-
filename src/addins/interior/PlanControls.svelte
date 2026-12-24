<script lang="ts">
 import type {Design} from './design'
 import type {viewport} from './viewport'
 import {handles,snapped,type Handle} from './handles'
 type Guide=NonNullable<ReturnType<ReturnType<typeof viewport>['dimensions']>>
 let {doc,guide,disabled,locate,stage}:{
  doc:Design;guide:Guide;disabled:boolean;locate:(id:string)=>void;stage:(id:string,value:number)=>void
 }=$props()
 let drag=$state.raw<{h:Handle;pointer:number;from:number;value:number;scale:number;source:Design}>()
 let suppress=false
 function down(e:PointerEvent,h:Handle){
  if(disabled||!e.isPrimary||e.button!==0)return
  suppress=false
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  drag={h,pointer:e.pointerId,from:h.vertical?e.clientY:e.clientX,value:doc.room[h.key],scale:guide.scale,source:doc}
 }
 function move(e:PointerEvent){
  if(!drag||drag.pointer!==e.pointerId)return
  const delta=(drag.h.vertical?e.clientY:e.clientX)-drag.from
  if(Math.abs(delta)<5&&!suppress)return
  suppress=true
  drag={...drag,value:snapped(doc,drag.h,delta,drag.scale)}
 }
 function end(e:PointerEvent){
  if(drag?.pointer!==e.pointerId)return
  move(e)
  const p=drag
  drag=undefined
  if(!disabled&&p.source===doc&&p.value!==doc.room[p.h.key])stage('room.'+p.h.key,p.value)
 }
 function nudge(e:KeyboardEvent,h:Handle){
  const keys=h.vertical?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight']
  if(!keys.includes(e.key))return
  e.stopPropagation();e.preventDefault()
  const next=+(Math.min(h.max,Math.max(h.min,doc.room[h.key]+(e.key===keys[0]?-.05:.05)*h.sign))).toFixed(6)
  if(next!==doc.room[h.key])stage('room.'+h.key,next)
 }
</script>
{#each handles(doc) as h (h.key)}
 {const dim=$derived(h.key==='width'||h.key==='depth')}
 <button class={['planSize',{depth:h.vertical}]} {disabled}
  title={'Drag or use arrows in 50 mm steps. Tap to edit '+h.label} aria-label={'Edit room '+h.label}
  style:left={(h.key==='depth'?guide.right:guide.left+h.x*guide.scale+(h.key==='windowBack'?18:0))+'px'}
  style:top={(h.key==='width'?guide.bottom:guide.top+h.y*guide.scale+(h.key==='doorRight'?18:0))+'px'}
  onkeydown={e=>nudge(e,h)} onpointerdown={e=>down(e,h)} onpointermove={move} onpointerup={end}
  onpointercancel={()=>drag=undefined} onlostpointercapture={()=>drag=undefined}
  onclick={e=>{if(!suppress||e.detail===0)locate('room.'+h.key);suppress=false}}>
  {#if drag?.h.key===h.key}{drag.value} m{:else if dim}{doc.room[h.key]} m{:else}{h.label}{/if}
 </button>
{/each}
<style>
 button{touch-action:none;cursor:ew-resize}
 .depth{cursor:ns-resize}
</style>
