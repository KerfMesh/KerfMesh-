<script lang="ts">
 import type {Design} from './design'
 import type {viewport} from './viewport'
 type Axis='width'|'depth'
 type Guide=NonNullable<ReturnType<ReturnType<typeof viewport>['dimensions']>>
 let {doc,guide,disabled,locate,stage}:{
  doc:Design;guide:Guide;disabled:boolean;locate:(id:string)=>void;stage:(id:string,value:number)=>void
 }=$props()
 let drag=$state.raw<{key:Axis;pointer:number;from:number;value:number;scale:number;source:Design}>()
 let suppress=false
 function down(e:PointerEvent,key:Axis){
  if(disabled||!e.isPrimary||e.button!==0)return
  suppress=false
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  drag={key,pointer:e.pointerId,from:key==='width'?e.clientX:e.clientY,value:doc.room[key],scale:guide.scale,source:doc}
 }
 function move(e:PointerEvent){
  if(!drag||drag.pointer!==e.pointerId)return
  const delta=(drag.key==='width'?e.clientX:e.clientY)-drag.from
  if(Math.abs(delta)<5&&!suppress)return
  suppress=true
  const m=Math.round((doc.room[drag.key]+delta/drag.scale)*20)/20
  drag={...drag,value:Math.max(2,Math.min(drag.key==='width'?10:9,m))}
 }
 function end(e:PointerEvent){
  if(drag?.pointer!==e.pointerId)return
  move(e)
  const p=drag
  drag=undefined
  if(!disabled&&p.source===doc&&p.value!==doc.room[p.key])stage('room.'+p.key,p.value)
 }
</script>
{#each ['width','depth'] as key}
 {const axis=$derived(key as Axis)}
 <button class={['planSize',{depth:key==='depth'}]} {disabled}
  title={'Drag to resize in 50 mm steps or tap to edit '+key} aria-label={'Edit room '+key}
  style:left={(key==='width'?guide.cx:guide.right)+'px'} style:top={(key==='width'?guide.bottom:guide.cy)+'px'}
  onpointerdown={e=>down(e,axis)} onpointermove={move} onpointerup={end}
  onpointercancel={()=>drag=undefined} onlostpointercapture={()=>drag=undefined}
  onclick={e=>{if(!suppress||e.detail===0)locate('room.'+key);suppress=false}}>
  {drag?.key===key?drag.value:doc.room[axis]} m
 </button>
{/each}
<style>
 button{touch-action:none;cursor:ew-resize}
 .depth{cursor:ns-resize}
</style>
