<script lang="ts">
 import {onMount} from 'svelte'
 import {follow,type Tracker} from '../../sdk/tracking'
 import {supported} from '../../sdk/depth'
 import {trackedSurface} from '../../sdk/spatial'
 import type {Changes} from '../../sdk/studio'
 import {RunPlacement} from './placement'
 import {crossSection} from './section'
 import type {V} from './model'
 let {v,tracker,set}:{v:V;tracker?:Tracker;set:(c:Changes)=>void}=$props()
 let root:HTMLDivElement,ctl:AbortController|undefined,stale:ReturnType<typeof setTimeout>|undefined
 let capable=$state<boolean>(),live=$state(false),notice=$state(''),guide=$state('')
 let ready=$state(false),started=$state(false),undo=$state(false),count=$state(0),total=$state(0)
 let runs:RunPlacement|undefined
 const profile=$derived(crossSection(v))
 function refresh(){
  if(!runs)return
  guide=runs.guide;ready=runs.ready;started=runs.started
  count=runs.placed.length;total=runs.total
  undo=runs.visible&&(started||count>0)
 }
 function end(keep:boolean){
  clearTimeout(stale);ctl?.abort();ctl=undefined
  live=false;ready=started=undo=false;runs=undefined
  if(!keep){count=total=0}
 }
 function mark(){
  if(!runs?.mark(performance.now()))runs?.receive(undefined,false,performance.now())
  refresh()
 }
 async function start(){
  if(!tracker||live)return
  notice='';live=true;count=total=0
  const session=runs=new RunPlacement(profile,v.gap)
  const request=ctl=new AbortController()
  refresh()
  try{
   await follow(tracker,root,request.signal,(hit,_project,tracked)=>{
    if(request.signal.aborted)return
    clearTimeout(stale)
    session.receive(hit,tracked,performance.now());refresh()
    stale=setTimeout(()=>{session.receive(undefined,false,performance.now());refresh()},350)
   },trackedSurface(()=>session.mesh))
  }catch{
   if(!request.signal.aborted)notice='Tracking stopped or unavailable. Retry on a supported AR device or use manual length.'
  }finally{if(request===ctl)end(false)}
 }
 onMount(()=>{
  let mounted=true
  void supported().then(ok=>{if(mounted)capable=ok&&!!tracker})
  function hide(){if(document.hidden)end(false)}
  function leave(){end(false)}
  document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',leave)
  return ()=>{mounted=false;leave();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',leave)}
 })
</script>
<div class="ar" bind:this={root}>
 {#if live}
  <div class={["aim",{ready}]}></div>
  <div class="panel">
   <b>{profile.label} · {count} placed · {total.toFixed(3)} m</b>
   <p>{guide}</p>
   <small>Live preview · real objects do not hide pipes. Keep your path clear.</small>
   <div class="controls">
    <button onclick={()=>end(false)}>Cancel</button>
    <button disabled={!undo} onclick={()=>{runs?.undo();refresh()}}>Undo</button>
    <button class="primary" disabled={!ready} onclick={mark}>{started?'Place section':'Mark start'}</button>
    <button disabled={!count} onclick={()=>end(true)}>Finish</button>
   </div>
  </div>
 {:else}
  <p>{v.profile} · {profile.label} · {v.gap} mm from the surface. Set the section in Section and clearance under Duct run → Route.</p>
  {#if capable}
   <p>Mark two points on one wall or ceiling. Check the green preview and place the run. Walk around it or add more runs. Physical objects will not hide the model. Keep your path clear.</p>
   <button onclick={start}>Start live camera</button>
  {:else if capable===false}
   <p role="status">Live placement needs immersive WebXR with surface detection and an overlay. Use 3D preview or enter a measured length on this device.</p>
  {:else}<p>Checking AR support…</p>{/if}
  {#if notice}<p role="alert">{notice}</p>{/if}
  {#if count}
   <p>Review {count} straight sections · {total.toFixed(3)} m combined. Check against a tape measure before pricing. Fittings and supports excluded.</p>
   <button onclick={()=>set({task:'By length',straightLength:+total.toFixed(3)})}>Use {total.toFixed(3)} m in By length</button>
   <button onclick={()=>end(false)}>Discard</button>
  {/if}
  <p>Placement lasts for this camera session. Only a reviewed length can be applied to the project.</p>
 {/if}
</div>
<style>
 .ar:xr-overlay{display:flex;align-items:flex-end;justify-content:center;background:transparent;color-scheme:light}
 .panel{background:#101c20eb;color:white;width:min(94vw,520px);padding:15px;border-radius:14px;margin-bottom:max(22px,env(safe-area-inset-bottom));box-sizing:border-box}
 .aim{position:absolute;top:50%;left:50%;width:22px;height:22px;transform:translate(-50%,-50%);border-radius:50%;box-shadow:0 0 0 2px #0007,inset 0 0 0 2px #0007;border:3px solid white}
 .aim.ready{border-color:#65ffca}.controls{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}
 p{font:14px/1.5 system-ui;margin:9px 0}small{font:12px/1.4 system-ui}
 button{border:1px solid #b5c2c5;border-radius:8px;padding:10px 12px;min-height:44px;font:inherit;color:#10252a;background:white;cursor:pointer}
 button.primary{background:#85f3d6;font-weight:600}button:disabled{opacity:.5;cursor:default}
</style>
