<script lang="ts">
 import {onMount,type Snippet} from 'svelte'
 import type {StudyDoc} from '../../sdk/studies'
 import {place} from './site-plan'
 import {ceilingSteps,roomFromCeiling,roomMark,type RoomMark,follow,type Hit,type Tracker} from '../../sdk/tracking'
 import {trackedSurface,type Vec} from '../../sdk/spatial'
 import type {Changes} from '../../sdk/studio'
 import {reference,register,siteMesh,aim} from './site-mesh'
 import type {Site} from './site-plan'
 let {tracker,s,proposal,fallback,set,children,doc}:{doc:StudyDoc;
  tracker:Tracker;s:Site;proposal?:Site;fallback:(e:unknown)=>void;set:(changes:Changes)=>void;children:Snippet
 }=$props()
 let root:HTMLDivElement,ctl:AbortController|undefined,timer:ReturnType<typeof setTimeout>,last=0
 let marks=$state.raw<Vec[]>([]),hit=$state.raw<Hit>(),live=$state(false),tracking=$state(false),error=$state('')
 let ceiling=$state(true),raw=$state.raw<Hit>(),points=$state.raw<RoomMark[]>([])
 let approximate=$state(false),matchedSize=$state('')
 const review=$derived(points.length===4?roomFromCeiling(points):undefined)
 const size=$derived([s.v.width,s.v.depth,s.v.height].join('/'))
 $effect(()=>{if(matchedSize&&size!==matchedSize)reset()})
 const corners=['back left','back right','front left']
 const ready=$derived(marks.length===3)
 const geometry=$derived.by(()=>{
  if(!ready)return new Float32Array()
  return register(siteMesh(s,false,proposal).data,marks)
 })
 function reset(){marks=[];points=[];error='';hit=raw=undefined;matchedSize='';approximate=false}
 function back(){
  if(ceiling)points=points.slice(0,-1)
  else marks=marks.slice(0,-1)
  error='';hit=raw=undefined
 }
 function accept(resize:boolean){
  if(!review)return
  try{
   const scan=review
   if(resize)set(place(doc,scan.size))
   matchedSize=resize?Object.values(scan.size).join('/'):size
   approximate=scan.approximate||!resize
   marks=scan.anchors;points=[];hit=raw=undefined;error=''
  }catch(e){error=(e as Error).message}
 }
 function stop(){
  ctl?.abort();ctl=undefined;clearTimeout(timer);reset();live=tracking=false
 }
 function receive(next:Hit|undefined,_project:unknown,tracked:boolean,current?:Hit){
  raw=tracked?current:undefined
  last=performance.now();hit=next;tracking=tracked
  clearTimeout(timer);timer=setTimeout(()=>{hit=raw=undefined;tracking=false},400)
 }
 function mark(force=false){
  const target=force?raw:hit
  if(!tracking||!target||performance.now()-last>350)return
  try{
   if(ready)set(aim(marks,s.end,target))
   else if(ceiling)points=roomMark(points,target,force)
   else{
    marks=reference(marks,target,s.v.width,s.v.depth)
    if(marks.length===3)matchedSize=size
   }
   error='';hit=raw=undefined
  }catch(e){error=(e as Error).message}
 }
 async function start(scan:boolean){
  ceiling=scan
  if(live)return
  const request=ctl=new AbortController()
  live=true
  try{await follow(tracker,root,request.signal,receive,trackedSurface(()=>geometry))}
  catch(e){if(!request.signal.aborted)fallback(e)}
  finally{if(ctl===request)stop()}
 }
 onMount(()=>{
  function hide(){if(document.hidden)stop()}
  document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',stop)
  return ()=>{stop();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',stop)}
 })
</script>
<div class="root" bind:this={root}>
 {#if live}<div class={['aim',{on:!!hit}]}></div>{/if}
 <div class="panel">
  {#if !live}
   <p>Mark three ceiling corners and any clear floor point. Keep your path clear.</p>
   <button class="primary" onclick={()=>start(true)}>Scan room in AR</button>
   <button onclick={()=>start(false)}>Match existing floor</button>
  {:else}
   <div class="actions">
    <button onclick={stop}>Exit AR</button>
    <button onclick={reset}>Realign</button>
    {#if !ready&&(points.length||marks.length)}<button onclick={back}>Back</button>{/if}
    {#if review}
     <button class="primary" disabled={!tracking||!!doc.room} onclick={()=>accept(true)}>Use scanned size</button>
     <button disabled={!tracking} onclick={()=>accept(false)}>Keep drawing size</button>
    {:else if !ready||s.v.station==='Run'}
     <button class="primary" disabled={!hit} onclick={()=>mark()}>{ready?'Use aimed length':'Mark point'}</button>
     {#if !ready&&ceiling&&points.length<3}
      <button disabled={!raw} onclick={()=>mark(true)}>Force selection</button>
     {/if}
    {/if}
   </div>
   {#if !tracking}<p>Tracking paused. Hold still over a surface.</p>
   {:else if review}
    <p>{review.approximate?'Approximate · forced point':'Measured'} · {review.size.width} × {review.size.depth} × {review.size.height} m. Check against the drawing ({s.v.width} × {s.v.depth} × {s.v.height} m).</p>
    {#if doc.room}<p>Linked room dimensions are locked.</p>{/if}
   {:else if !ready&&ceiling}
    <p>{points.length+1}/4 · {ceilingSteps[points.length]}. {points.length<3?'If the corner is hidden, force a nearby edge. This is approximate.':''}</p>
   {:else if !ready}<p>Mark the {corners[marks.length]} floor corner · {s.v.width} × {s.v.depth} m</p>
   {:else}<p>{approximate?'Approximate alignment.':'Room matched.'} Check alignment before placing. Objects do not hide geometry.</p>{/if}
   {#if error}<p role="alert">{error}</p>{/if}
  {/if}
  {#if !live||ready&&tracking}{@render children()}{/if}
 </div>
</div>
<style>
 .root:xr-overlay{background:transparent;display:flex;align-items:flex-end;justify-content:center;color-scheme:light}
 .root:xr-overlay .panel{width:min(96vw,520px);max-height:43dvh;overflow:auto;background:#fffffff5;color:#171b1e;border-radius:14px;padding:12px;margin-bottom:max(12px,env(safe-area-inset-bottom));font:14px system-ui;box-sizing:border-box}
 .aim{position:absolute;inset:50% auto auto 50%;transform:translate(-50%,-50%);width:20px;height:20px;border:3px solid white;border-radius:50%;box-shadow:0 0 0 2px #0007}
 .aim.on{border-color:#63f4be}
 .actions{display:flex;gap:5px;flex-wrap:wrap;position:sticky;top:0;background:white;padding:4px 0}
 button{cursor:pointer;background:white;color:#191c20;border:1px solid #ccc;border-radius:8px;padding:8px;font:inherit;min-height:42px}
 .primary{background:#182123;color:white}button:disabled{opacity:.5}
 p{margin:7px 0;line-height:1.4}
</style>
