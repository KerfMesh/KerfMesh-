<script lang="ts">
 import {onMount,type Snippet} from 'svelte'
 import {follow,type Hit,type Tracker} from '../../sdk/tracking'
 import {trackedSurface,type Vec} from '../../sdk/spatial'
 import type {Changes} from '../../sdk/studio'
 import {reference,register,siteMesh,aim} from './site-mesh'
 import type {Site} from './site-plan'
 let {tracker,s,proposal,fallback,set,children}:{
  tracker:Tracker;s:Site;proposal?:Site;fallback:(e:unknown)=>void;set:(changes:Changes)=>void;children:Snippet
 }=$props()
 let root:HTMLDivElement,ctl:AbortController|undefined,timer:ReturnType<typeof setTimeout>,last=0
 let marks=$state.raw<Vec[]>([]),hit=$state.raw<Hit>(),live=$state(false),tracking=$state(false),error=$state('')
 const corners=['back left','back right','front left']
 const ready=$derived(marks.length===3)
 const geometry=$derived.by(()=>{
  if(!ready)return new Float32Array()
  return register(siteMesh(s,false,proposal).data,marks)
 })
 function reset(){marks=[];error='';hit=undefined}
 function stop(){
  ctl?.abort();ctl=undefined;clearTimeout(timer);reset();live=tracking=false
 }
 function receive(next:Hit|undefined,_project:unknown,tracked:boolean){
  last=performance.now();hit=next;tracking=tracked
  clearTimeout(timer);timer=setTimeout(()=>{hit=undefined;tracking=false},400)
 }
 function mark(){
  if(!hit||performance.now()-last>350)return
  try{
   if(ready)set(aim(marks,s.end,hit))
   else marks=reference(marks,hit,s.v.width,s.v.depth)
   error='';hit=undefined
  }catch(e){error=(e as Error).message}
 }
 async function start(){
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
   <p>Check the room size first. Mark three floor corners in order to match the saved drawing. Keep your path clear.</p>
   <button class="primary" onclick={start}>Match room in AR</button>
  {:else}
   <div class="actions">
    <button onclick={stop}>Exit AR</button>
    <button onclick={reset}>Realign</button>
    {#if !ready||s.v.station==='Run'}
     <button class="primary" disabled={!hit} onclick={mark}>{ready?'Use aimed length':'Mark corner '+(marks.length+1)}</button>
    {/if}
   </div>
   {#if !tracking}<p>Tracking paused. Hold still over a surface.</p>
   {:else if !ready}<p>Mark the {corners[marks.length]} floor corner · {s.v.width} × {s.v.depth} m</p>
   {:else}<p>Room matched. Aimed length snaps to the nearest plan axis. Check before placing. Objects do not hide geometry.</p>{/if}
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
