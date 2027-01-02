<script lang="ts">
 import DesignReview from '../../sdk/ui/DesignReview.svelte'
 import type {Snapshot} from '../../sdk/design-link'
 import {readRoom} from './share'
 import type {Design} from './design'
 import {viewport} from './viewport'
 let {snapshot}:{snapshot:Snapshot}=$props()
 let scene:ReturnType<typeof viewport>|undefined,failed=$state(false),mode=$state('Room'),percent=$state(100)
 function load(canvas:HTMLCanvasElement,d:Design){
  const noop=()=>{}
  try{
   scene=viewport(canvas,{tool:()=> 'Orbit',select:noop,cameraChanged:noop,begin:()=>false,physics:()=>false,
    drop:noop,move:noop,magnify:value=>percent=value,fail:()=>failed=true,thumbnail:noop},false)
   scene.update(d)
   return ()=>scene?.dispose()
  }catch{failed=true}
 }
 function view(name:string){mode=name;scene?.view(name)}
</script>
{#await readRoom(snapshot.geometry)}
 <p>Opening the room…</p>
{:then d}
 <DesignReview {snapshot} title="Room design" description={d.room.width+' × '+d.room.depth+' m · '+d.room.height+' m high · '+d.parts.length+' pieces'}>
  <canvas aria-label="Interactive 3D room" {@attach node=>load(node,d)}></canvas>
  {#if failed}<p role="alert">3D unavailable. Try a current browser.</p>
  {:else}
   <div role="group" aria-label="Room view">
    {#each ['Room','Plan','Front'] as name}
     <button aria-pressed={name===mode} onclick={()=>view(name)}>{name}</button>
    {/each}
    <button aria-label="Zoom out" onclick={()=>scene?.zoom(.8)}>−</button>
    <button aria-label="Reset view" onclick={()=>view('Room')}>{percent}%</button>
    <button aria-label="Zoom in" onclick={()=>scene?.zoom(1.25)}>+</button>
   </div>
   <p>Drag to {mode==='Room'?'rotate':'pan'} · Pinch to zoom · Tap the percentage to reset</p>
  {/if}
 </DesignReview>
{:catch}
 <p>Unable to open this room. Check your connection or ask for a new link.</p><a href="/">Designed with KerfMesh</a>
{/await}
<style>
 canvas{width:100%;height:clamp(250px,50svh,560px);display:block;border-radius:12px;touch-action:none;cursor:grab;background:#e8eeed}
 div{display:flex;gap:5px;flex-wrap:wrap;margin-top:10px}
 button{flex:1;min-height:44px;min-width:44px;background:#fff;border:1px solid #cdd7d5;color:#172627;font:600 .875rem system-ui;border-radius:8px;cursor:pointer}
 button[aria-pressed=true]{background:#172627;color:white}p{font-size:.9rem;color:#495c60}
</style>
