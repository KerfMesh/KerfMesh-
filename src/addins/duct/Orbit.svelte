<script lang="ts">
 import Icon from '../../sdk/ui/Glyph.svelte'
 import {onMount} from 'svelte'
 import {viewPointers} from '../../sdk/view-gestures'
 import {orbit} from '../../sdk/spatial'
 import type {StudyDoc} from '../../sdk/studies'
 import RouteGuides from './RouteGuides.svelte'
 import {layout,hitGuide,type Routes,type Layout} from './guides'
 import {scene} from './solid'
 let {doc,geometry,guides,pick}:{guides?:Routes;pick?:(way:string)=>void;doc:StudyDoc;geometry?:ReturnType<typeof scene>}=$props()
 const model=$derived(geometry??scene(doc))
 let canvas:HTMLCanvasElement
 let yaw=$state(.46),pitch=$state(.47),zoom=$state(1),message=$state('')
 let painter=$state.raw<ReturnType<typeof orbit>>()
 let x=$state(0),y=$state(0)
 const gestures=viewPointers(()=>({x,y,yaw,pitch,zoom,roll:0}),next=>{
  x=next.x;y=next.y;yaw=next.yaw;pitch=next.pitch;zoom=next.zoom
 },()=>({mode:'orbit'}))
 let view=$state.raw<Layout>()
 type Pointer=PointerEvent & {currentTarget:HTMLCanvasElement}
 let expanded=$state(false)
 let tap:{id:number;x:number;y:number;way:string;source:Routes}|undefined
 function down(e:Pointer){
  const r=canvas.getBoundingClientRect()
  const way=drawn===guides?hitGuide(view,e.clientX-r.left,e.clientY-r.top):undefined
  tap=way&&e.isPrimary&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY,way,source:guides}:undefined
  gestures.down(e)
 }
 function move(e:Pointer){
  if(tap?.id===e.pointerId&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=8)return
  if(tap?.id===e.pointerId)tap=undefined
  gestures.move(e)
 }
 function end(e:Pointer){
  gestures.end(e)
  const t=tap
  tap=undefined
  if(!t||e.type!=='pointerup'||t.id!==e.pointerId||t.source!==guides)return
  if(Math.hypot(e.clientX-t.x,e.clientY-t.y)>8)return
  const r=canvas.getBoundingClientRect()
  if(hitGuide(view,e.clientX-r.left,e.clientY-r.top)===t.way)pick?.(t.way)
 }
 // Sample the latest pose once per display frame. Keep guide hit targets
 // tied to the mesh that actually reached the canvas.
 let frame:number|undefined,drawn:Routes
 const pose=$derived({painter,model,guides,yaw,pitch,zoom,x,y})
 function paint(){
  frame=undefined
  const {painter,model,guides,yaw,pitch,zoom,x,y}=pose
  if(!painter||!canvas.clientWidth||!canvas.clientHeight)return
  painter.render(model.data,model.center,model.radius,yaw,pitch,zoom,x,y)
  view=guides?layout(guides,painter.project,canvas.clientWidth,canvas.clientHeight):undefined
  drawn=guides
 }
 function schedule(){
  if(frame===undefined&&painter&&!document.hidden)frame=requestAnimationFrame(paint)
 }
 function interrupt(){
  tap=undefined;gestures.clear()
  if(frame!==undefined)cancelAnimationFrame(frame)
  frame=undefined
 }
 function visibility(){if(document.hidden)interrupt();else schedule()}
 $effect(()=>{void pose;schedule()})
 function turn(x:number,y:number){
  yaw+=x;pitch=Math.max(-1.55,Math.min(1.55,pitch+y))
 }
 function reset(){tap=undefined;gestures.clear();x=y=0;yaw=.46;pitch=.47;zoom=1}
 onMount(()=>{
  const observer=new ResizeObserver(schedule)
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('blur',clearGesture)
  window.addEventListener('resize',clearGesture)
  function clearGesture(){tap=undefined;gestures.clear()}
  function init(){
   try{painter=orbit(canvas);message='';observer.observe(canvas)}
   catch{message='3D drawing unavailable. The measured drawings remain available below.'}
  }
  function lost(e:Event){e.preventDefault();interrupt();drawn=undefined;view=undefined;painter=undefined;message='Graphics paused. Waiting for recovery.'}
  init()
  canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',init)
  return ()=>{
   interrupt();observer.disconnect();painter?.dispose()
   document.removeEventListener('visibilitychange',visibility)
   window.removeEventListener('blur',clearGesture)
   window.removeEventListener('resize',clearGesture)
   canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',init)
  }
 })
</script>
<div class={["orbit",{compact:!!pick}]}>
 {#if message}<p role="status">{message}</p>{/if}
 <div class="stage">
 <canvas bind:this={canvas} class={{hidden:!!message}} aria-label={'3D preview · '+model.label}
  onpointerdown={down} onpointermove={move}
  onpointerup={end} onpointercancel={end} onlostpointercapture={end}></canvas>
 {#if view&&!message}<RouteGuides {view} dark/>{/if}
 </div>
 {#if !message}
  {#if pick}
   <button class="view" aria-expanded={expanded} aria-label="View controls" title="View controls" onclick={()=>expanded=!expanded}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2L20 6.5V15L12 19.5L4 15V6.5ZM4 6.5L12 11L20 6.5M12 11V19.5M2 18Q12 26 22 18M22 21V18H19"/></svg>
    {Math.round(zoom*100)}%
   </button>
  {/if}
  {#if !pick||expanded}
  <div class="toolbar" role="group" aria-label="3D view controls">
   <div class="controls">
    <button aria-label="Rotate view left" title="Rotate view left" onclick={()=>turn(-.45,0)}><Icon name="rotate"/></button>
    <button aria-label="Rotate view right" title="Rotate view right" onclick={()=>turn(.45,0)}><Icon name="rotate"/></button>
   </div>
   <div class="controls">
    <button aria-label="Zoom out" title="Zoom out" onclick={()=>zoom=Math.max(.35,zoom/1.25)}><Icon name="minus"/></button>
    <button aria-label="Zoom in" title="Zoom in" onclick={()=>zoom=Math.min(3,zoom*1.25)}><Icon name="plus"/></button>
   </div>
   <div class="controls presets">
    <button aria-pressed={pitch===1.53} onclick={()=>pitch=1.53}>Top</button>
    <button aria-pressed={pitch===-1.17} onclick={()=>pitch=-1.17}>Below</button>
    <button aria-label="Reset view" title="Reset view" onclick={reset}><Icon name="fit"/><span>Reset</span></button>
   </div>
  </div>
  <p><strong>{model.label}</strong> Drag to rotate · Pinch to zoom · Pan with two fingers</p>
  {/if}
 {/if}
</div>
<style>
 .compact{position:relative}
 .orbit.compact{padding:0;margin:0;background:transparent}
 .compact canvas{height:clamp(218px,34svh,440px)}
 .view{position:absolute;bottom:auto;top:6px;left:6px;background:#142225dd;color:white;border:1px solid #ffffff50;min-height:42px;display:flex;gap:5px;align-items:center;font:600 12px system-ui;padding:6px 8px}
 .view svg{width:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linejoin:round}
 .stage{position:relative}
 .orbit{background:#f1f5f4;padding:12px;border-radius:9px;margin-top:12px;min-width:0}
 canvas{position:relative;inset:auto;width:100%;height:clamp(220px,38vh,450px);display:block;touch-action:none;user-select:none;-webkit-touch-callout:none;cursor:grab;border-radius:7px;background:radial-gradient(ellipse at 51% 36%,#405053,#192429 80%)}
 canvas:active{cursor:grabbing}.hidden{display:none}
 .orbit{container-type:inline-size}
 p{font:12px/1.5 system-ui;color:#566166;margin:7px 0}
 strong{display:block;color:#273236;font-size:13px;font-weight:600}
 .toolbar{display:grid;grid-template-columns:1fr 1fr 1.65fr;gap:6px;margin-top:8px}
 .controls{display:flex;align-items:center;background:#ebeff1;border-radius:10px;padding:2px}
 .controls button{display:flex;align-items:center;justify-content:center;gap:5px;flex:1;min-width:0;min-height:44px;padding:3px;background:transparent;border:0;font:550 13px system-ui}
 .controls:first-child button:first-child :global(svg){transform:scaleX(-1)}
 .controls button:hover,.controls button[aria-pressed=true]{background:white;box-shadow:0 1px 4px #1926321a}
 .presets button:last-child{flex:1.35}
 @container(max-width:450px){
  .presets span{display:none}
  .presets button:last-child{flex:1}
 }
 @container(max-width:340px){
  .toolbar{grid-template-columns:1fr 1fr}
  .presets{grid-column:1/-1}
  .presets span{display:inline}
 }
 button{font:inherit;cursor:pointer;border:1px solid #c9d0cf;border-radius:6px;background:white;padding:9px 12px;color:#243032;min-width:42px}
</style>
