<script lang="ts">
 import {onMount} from 'svelte'
 import {ceilingSteps,roomFromCeiling,roomMark,type RoomMark,axes,follow,segment,type Tracker,type Hit,type Project} from '../../sdk/tracking'
 import type {Point} from '../../sdk/survey'
 import type {Item,Design} from './design'
 import {distanceLine} from './align'
 import {floorPoint,measured,traced,locate,silhouette} from './tracked'
 import type {DraftRoom} from './reconstruct'
 let {tracker,doc,item,room,place,distance,fallback}:{
  fallback?:(e:unknown)=>void
  tracker:Tracker;doc:Design;item?:Item;room?:(layout:DraftRoom)=>void
  place?:(next:Item)=>void;distance?:(value:ReturnType<typeof measured>,details:ReturnType<typeof segment>)=>void
 }=$props()
 let root:HTMLDivElement
 let ctl:AbortController|undefined
 let live=$state(false),hits=$state.raw<Point[]>([]),hit=$state.raw<Hit>(),last=0
 let first:Hit|undefined,stale:ReturnType<typeof setTimeout>|undefined
 let problem=$state(''),guide=$state(''),lines=$state(''),valid=$state(false),rotation=$state(0)
 let ceiling=$state(false),marks=$state.raw<RoomMark[]>([]),raw=$state.raw<Hit>()
 const steps=$derived(distance?['Start point','End point']:item?['Back-left floor corner','Back-right floor corner','Furniture centre on floor']:
  ceiling?ceilingSteps:['Back-left floor corner','Back-right floor corner','Front-left floor corner','Ceiling'])
 const label=$derived(distance?'Measure in AR':item?'Position '+item.kind+' in AR':'Trace room in AR')
 function reset(){clearTimeout(stale);marks=[];raw=undefined;first=undefined;hits=[];lines=problem=guide='';valid=false;hit=undefined}
 function stop(){
  ctl?.abort();ctl=undefined;live=false;reset()
 }
 function receive(h:Hit|undefined,project:Project,tracked:boolean,current?:Hit){
  raw=tracked?current:undefined
  clearTimeout(stale)
  stale=setTimeout(()=>{valid=false;hit=raw=undefined;lines='';guide='Tracking paused. Hold still to resume.'},350)
  hit=h;last=performance.now();lines='';valid=false
  if(ceiling){previewCeiling(h);return}
  if(!h){guide='Sweep slowly and hold still over a surface.';return}
  try{
   if(distance){
    const result=distanceLine(hits[0],h,project,first?.spreadM)
    lines=result.path;guide=result.label
   }
   else if(hits.length<3){
    previewFloor(h,project)
   }else{
    const height=h.point[1]-hits[0][1]
    if(Math.abs(h.up)<.94||height<2.1||height>5)throw Error('Aim at the flat ceiling above the floor.')
    guide='Height ≈ '+height.toFixed(2)+' m'
   }
   valid=true
  }catch(e){guide=(e as Error).message}
 }
 function previewFloor(h:Hit,project:Project){
    floorPoint(h,hits[0])
    if(hits.length===1){
     const frame=axes(hits[0],h.point)
     if(item&&Math.abs(frame.width-doc.room.width)>.12)throw Error('Mark the full '+doc.room.width+' m back wall within 12 cm.')
     guide='Back wall ≈ '+frame.width.toFixed(2)+' m'
    }else if(hits.length===2&&item){
     const result=locate(doc,item,hits[0],hits[1],h,rotation)
     lines=silhouette(result.item,result.frame,project)
     if(!result.clear)throw Error('Blocked by the modelled room or furniture.')
     guide=result.item.x+' m from left · '+result.item.z+' m from back'
    }else if(hits.length===2){
     const [x,,z]=axes(hits[0],hits[1]).local(h.point)
     if(Math.abs(x)>.15||z<2)throw Error('Aim at the front-left corner, opposite mark 1.')
     guide='Depth ≈ '+z.toFixed(2)+' m'
    }else guide='Ready to mark'
 }
 function previewCeiling(h?:Hit){
  if(!h){guide='Hold steady or force a nearby tracked edge.';return}
  try{
   const next=roomMark(marks,h)
   if(next.length===4){
    const {size,approximate}=roomFromCeiling(next)
    guide=(approximate?'Approximate · ':'')+size.width+' × '+size.depth+' × '+size.height+' m'
   }else guide='Mark the corner or force a nearby point for approximate alignment.'
   valid=true
  }catch(e){guide=(e as Error).message}
 }
 function capture(force=false){
  const target=force?raw:hit
  if(!target||performance.now()-last>350)return
  try{
   const next=roomMark(marks,target,force)
   if(next.length===4){
    const scan=roomFromCeiling(next)
    room?.(traced(doc,[...scan.anchors,scan.top]))
    stop();return
   }
   marks=next;hits=next.map(m=>m.point);hit=raw=undefined;valid=false;problem=''
  }catch(e){problem=(e as Error).message}
 }
 function mark(){
  if(ceiling){capture();return}
  markFloor()
 }
 function markFloor(){
  if(!valid||!hit||performance.now()-last>350){valid=false;return}
  const next=[...hits,hit.point]
  problem=''
  try{
   if(next.length<steps.length){if(!hits.length)first=hit;hits=next;valid=false;return}
   if(distance)distance(measured(next[0],next[1]),segment(first!,hit))
   else if(item&&place){
    const p=locate(doc,item,hits[0],hits[1],hit,rotation)
    if(!p.clear)throw Error('Blocked position.')
    place(p.item)
   }else room?.(traced(doc,next))
   stop()
  }catch(e){problem=(e as Error).message}
 }
 async function start(scan=false){
  ceiling=scan
  reset();live=true;rotation=item?.rotation??0
  const request=ctl=new AbortController()
  try{await follow(tracker,root,request.signal,receive)}
  catch(e){
   if(!request.signal.aborted){stop();fallback?.(e);problem='AR tracking unavailable or interrupted. Use manual editing or retry.'}
  }
 }
 onMount(()=>{
   const hide=()=>{if(document.hidden)stop()}
   document.addEventListener('visibilitychange',hide)
   window.addEventListener('pagehide',stop)
   return ()=>{stop();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',stop)}
 })
</script>
<div class="arRoot" bind:this={root}>
 {#if live}
  <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
   <path d={lines} stroke={valid?'#83ffcc':'#ff876b'} fill="none" stroke-width="3" vector-effect="non-scaling-stroke"/>
  </svg>
  <div class="reticle" style:border-color={valid?'#83ffcc':'white'}></div>
  <div class="arPanel">
   <b>{hits.length+1}/{steps.length} · {steps[hits.length]}</b>
   <p>{guide||'Starting tracking…'}</p>
   {#if problem}<p role="alert">{problem}</p>{/if}
   <div class="arBar">
    <button onclick={stop}>Cancel</button>
    <button disabled={!hits.length} onclick={()=>{marks=marks.slice(0,-1);hits=hits.slice(0,-1);if(!hits.length)first=undefined;valid=false;problem=lines=guide=''}}>Back</button>
    {#if item&&hits.length===2}<button onclick={()=>{rotation=(rotation+90)%360;valid=false}}>Turn 90°</button>{/if}
    {#if ceiling&&hits.length<3}<button disabled={!raw} onclick={()=>capture(true)}>Force selection</button>{/if}
    <button class="mark" disabled={!valid} onclick={mark}>{hits.length===steps.length-1?'Review':'Mark'}</button>
   </div>
  </div>
 {:else}
  <button class="launch" onclick={()=>start(!distance&&!item)}>{label}</button>
  {#if !item&&!distance}<button onclick={()=>start(false)}>Use floor corners instead</button>{/if}
  <p>{distance?'Aim at two points and hold steady.':item?'Mark the back wall, then aim at clear floor to preview the full-size outline. Only modelled obstacles are checked.':'Mark three ceiling corners and any clear floor point. Forced points are approximate.'} Allow AR access and keep your path clear.</p>
  {#if problem}<p role="alert">{problem}</p>{/if}
 {/if}
</div>
<style>
 .arRoot:xr-overlay{display:flex;justify-content:center;align-items:flex-end;background:transparent}
 .arPanel{width:min(460px,95vw);background:#ffffffef;border-radius:14px;padding:16px;margin:0 auto 14px;color:#151515}
 svg,.reticle{position:absolute;pointer-events:none;display:none}
 .arRoot:xr-overlay svg{display:block;inset:0;width:100%;height:100%;filter:drop-shadow(0 1px 1px black)}
 .arRoot:xr-overlay .reticle{display:block;left:50%;top:50%;transform:translate(-50%,-50%);border:3px solid white;box-shadow:0 0 0 1px #0006;width:25px;height:25px;border-radius:50%}
 .arBar{display:flex;gap:6px;flex-wrap:wrap}
 .arRoot button{border:1px solid #ccc;min-height:40px;justify-content:center;flex:auto}
 .arRoot .mark{background:#19191a;color:white}
 .launch{width:100%;margin-top:8px}
 p{font:13px/1.5 system-ui;color:#454545;margin:6px 0}
 p[role=alert]{color:#a43318}
</style>
