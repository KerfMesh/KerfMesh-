<script lang="ts">
 import Quantity from './Quantity.svelte'
 import {onMount,type Snippet} from 'svelte'
 import {matchScreen,type CameraProvider} from '../capture'
 import {viewPointers} from '../view-gestures'
 import {watchView,type ViewUpdate} from '../view-lock'
 import CameraBackdrop from './CameraBackdrop.svelte'
 import {orbit,type Vec} from '../spatial'
 import type {Field} from '../studio'
 let {camera,model,fields,value,edit,children,autoStart,appLink}:{
  appLink:string
  autoStart:boolean
  camera?:CameraProvider;model:()=>{data:Float32Array;center:Vec;radius:number;label:string;anchors?:[Vec,Vec]}
  fields:Field[];value:(id:string)=>number;edit:(id:string,n:number)=>void;children:Snippet
 }=$props()
 let canvas:HTMLCanvasElement
 let video=$state.raw<HTMLVideoElement>(),tracking=$state.raw<ViewUpdate|{kind:'starting'}>()
 let cancel:(()=>void)|undefined
 const pinned=$derived(!!tracking&&tracking.kind!=='error')
 function clearPin(){
  cancel?.();cancel=undefined;tracking=undefined
 }
 function onVideo(source?:HTMLVideoElement){
  gestures.clear();clearPin();video=source
 }
 function pin(){
  if(!video||marks||pinned)return
  gestures.clear()
  tracking={kind:'starting'}
  try{cancel=watchView(video,result=>tracking=result)}
  catch{tracking={kind:'error',message:'View matching unavailable. Use manual alignment.'}}
 }
 let problem=$state('')
 let painter=$state.raw<ReturnType<typeof orbit>>()
 let x=$state(0),y=$state(0),yaw=$state(.35),pitch=$state(.28),zoom=$state(1),roll=$state(0),turn=$state(true)
 const gestures=viewPointers(()=>({x,y,yaw,pitch,zoom,roll}),next=>{
  x=next.x;y=next.y;yaw=next.yaw;pitch=next.pitch;zoom=next.zoom;roll=next.roll
 },()=>({mode:'camera',move:!turn}))
 const mesh=$derived(model())
 // The camera feed and CSS pan/zoom run independently of mesh rotation.
 // Draw the latest rotation once even when several touches arrive together.
 const pose=$derived({mesh,yaw,pitch})
 let frame:number|undefined
 function paint(){
  frame=undefined
  if(!painter||document.hidden)return
  const {mesh,yaw,pitch}=pose
  try{painter.render(mesh.data,mesh.center,mesh.radius,yaw,pitch,1)}
  catch{problem='3D preview unavailable. You can still edit dimensions.'}
 }
 function schedule(){
  if(frame===undefined&&painter&&!document.hidden)frame=requestAnimationFrame(paint)
 }
 function pause(){
  if(frame!==undefined)cancelAnimationFrame(frame)
  frame=undefined
  clearGesture()
 }
 function clearGesture(){gestures.clear();marks=undefined}
 function visibility(){if(document.hidden)pause();else schedule()}
 $effect(()=>{void pose;schedule()})
 function reset(){gestures.clear();marks=undefined;matchNote='';x=y=roll=0;yaw=.35;pitch=.28;zoom=1;turn=true}
 const limit=(n:number,max:number)=>Math.min(max,Math.max(-max,n))
 function move(dx:number,dy:number){
  if(turn){yaw-=dx*5;pitch=limit(pitch+dy*5,1.55)}
  else{x=limit(x+dx,5);y=limit(y+dy,5)}
 }
 type Pair=[number,number]
 let marks=$state.raw<Pair[]>(),matchNote=$state('')
 function anchor(e:PointerEvent & {currentTarget:HTMLButtonElement}){
  if(!marks||!mesh.anchors)return
  const r=e.currentTarget.getBoundingClientRect()
  const tap:Pair=[e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2]
  if(!marks.length){marks=[tap];return}
  function projected(p:Vec):Pair{
   const q=painter?.project(p)
   if(!q)throw Error('Rotate to face the back wall.')
   return [(q[0]-.5)*r.width,(q[1]-.5)*r.height]
  }
  try{
   const fit=matchScreen(projected(mesh.anchors[0]),projected(mesh.anchors[1]),marks[0],tap)
   x=fit.x/r.width;y=fit.y/r.height;roll=fit.roll;zoom=fit.zoom
   matchNote='Two corners aligned on screen. Check the other corners and adjust the view.'
  }catch(e){matchNote=(e as Error).message}
  marks=undefined
 }
 function begin(e:PointerEvent & {currentTarget:HTMLButtonElement}){
  if(marks){
   if(e.isPrimary&&e.button===0)anchor(e)
   return
  }
  gestures.down(e)
 }
 function key(e:KeyboardEvent){
  const shift:Record<string,number[]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}
  const d=shift[e.key]
  if(d){e.preventDefault();move(d[0]*.025,d[1]*.025)}
 }
 function input(f:Field,node:HTMLInputElement){
  if(node.reportValidity())edit(f.id,node.valueAsNumber)
  // A host command can reject the value. Re-read after its reactive update.
  queueMicrotask(()=>node.value=String(value(f.id)))
 }
 onMount(()=>{
  const observer=new ResizeObserver(schedule)
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('blur',clearGesture)
  window.addEventListener('resize',clearGesture)
  function init(){
   try{painter=orbit(canvas);problem='';observer.observe(canvas)}
   catch{problem='3D drawing unavailable.'}
  }
  function lost(e:Event){e.preventDefault();pause();painter=undefined;problem='Graphics paused.'}
  init()
  canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',init)
  return ()=>{
   pause();clearPin();observer.disconnect();painter?.dispose()
   document.removeEventListener('visibilitychange',visibility)
   window.removeEventListener('blur',clearGesture)
   window.removeEventListener('resize',clearGesture)
   canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',init)
  }
 })
</script>
<div class="manual">
 <CameraBackdrop {camera} {autoStart} {appLink} {onVideo}>
  {#snippet tools()}
   <div class="pin">
    <button disabled={!!marks||!!problem} aria-pressed={pinned} onclick={()=>pinned?clearPin():pin()}>{pinned?'Unpin view':'Pin this view'}</button>
    <div role="status">
     {#if tracking?.kind==='matched'}{tracking.holding?'Hold still · checking alignment…':'View matched · Check alignment before measuring.'}
     {:else if tracking?.kind==='searching'}Point back at the pinned view, or unpin to show the model manually.
     {:else if tracking?.kind==='starting'}Hold still while the camera finds details…
     {:else if tracking?.kind==='error'}{tracking.message}
     {:else if marks}Finish matching the corners before pinning.
     {:else}Align the model, then pin. Include fixed details like a window or shelf.{/if}
    </div>
   </div>
  {/snippet}
  <div class="overlay" style:visibility={tracking?.kind==='searching'?'hidden':'visible'}
    style:transform={tracking?.kind==='matched'?tracking.matrix:'none'}>
  <canvas bind:this={canvas} style:transform={'translate('+x*100+'%,'+y*100+'%) rotate('+roll+'deg) scale('+zoom+')'}></canvas>
  </div>
  {#if pinned}
   <span>{tracking?.kind==='searching'?'Looking for original view':tracking?.kind==='matched'?tracking.holding?'Checking view…':'View matched':'Pinning…'}</span>
  {:else}
  <button class="target" aria-label="Drag to adjust the view. Pinch to zoom, twist to turn or slide two fingers to move. Arrow keys also adjust the view." onpointerdown={begin}
    onpointermove={gestures.move} onpointerup={gestures.end} onpointercancel={gestures.end}
    onlostpointercapture={gestures.end} onkeydown={key}></button>
  {#if marks}
   <span>Tap the back {marks.length?'right':'left'} floor corner</span>
   {#if marks.length}<i style:left={'calc(50% + '+marks[0][0]+'px)'} style:top={'calc(50% + '+marks[0][1]+'px)'}></i>{/if}
  {:else}<span>{turn?'Drag to rotate':'Drag to move'} · {Math.round(zoom*100)}%</span>{/if}
  {/if}
 </CameraBackdrop>
 {#if problem}<div role="status">{problem}</div>{/if}
 {#if !pinned}
 {#if mesh.anchors}
  <button aria-pressed={!!marks} onclick={()=>{gestures.clear();marks=marks?undefined:[];matchNote=''}}>{marks?'Cancel match':'Match room corners'}</button>
  <div role="status">{matchNote||'Rotate to face the back wall, then match its two floor corners.'}</div>
 {/if}
 {/if}
 {#if !fields.length}{@render children()}{/if}
 {#if !pinned}
 {#if !marks}<div class="hint">Pinch to zoom · Twist to turn · Slide two fingers to move</div>{/if}
 <div class="bar">
  <button aria-pressed={!turn} onclick={()=>turn=false}>Move</button>
  <button aria-pressed={turn} onclick={()=>turn=true}>Rotate</button>
  <button aria-label="Roll left" onclick={()=>roll-=5}>↶</button>
  <button aria-label="Roll right" onclick={()=>roll+=5}>↷</button>
  <button aria-label="Zoom out" onclick={()=>zoom=Math.max(.15,zoom/1.2)}>−</button>
  <button aria-label="Zoom in" onclick={()=>zoom=Math.min(10,zoom*1.2)}>+</button>
  <button onclick={reset}>Reset</button>
 </div>
 {/if}
 <b>{mesh.label}</b>
 <div> {#if video}View matching is approximate and works near the original viewpoint. The pin clears when the camera closes.{:else}Screen preview only. Align the model manually.{/if} Enter measured values below.</div>
 {#if fields.length}<div class="measures">
  {#each fields as f (f.id)}
   <div class="numeric">{f.label}
    <Quantity name={f.label} unit={f.unit} value={value(f.id)} commit={node=>input(f,node)}>
     <input aria-label={f.label+' ('+f.unit+')'} type="text" role="spinbutton" inputmode="decimal" required min={f.min} max={f.max} step="any"/>
    </Quantity>
   </div>
  {/each}
 </div>{/if}
 {#if fields.length}{@render children()}{/if}
</div>
<style>
 i{position:absolute;pointer-events:none;transform:translate(-50%,-50%);width:14px;height:14px;border-radius:50%;background:#5bfcce;border:2px solid black}
 .manual{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;color:#252729;font:13px/1.46 system-ui;margin:10px 0}
 .pin{display:flex;gap:10px;align-items:center;background:#eff4f3;padding:9px;border-radius:10px;flex-wrap:wrap}
 .pin button{min-height:44px;background:#182123;color:white;flex:0 0 auto}
 .pin button:disabled{opacity:.55}
 .pin div{flex:1 1 130px}
 .overlay{transform-origin:0 0;pointer-events:none}
 canvas,.target,.overlay{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
 button.target{touch-action:none;user-select:none;-webkit-touch-callout:none;cursor:grab;background:transparent;border:0}
 .hint{font-size:12px;color:#475857}
 .target:focus-visible{outline:3px solid white;outline-offset:-4px}
 span{position:absolute;pointer-events:none;left:9px;bottom:9px;padding:4px 9px;background:#141516d9;color:white;border-radius:8px}
 .bar{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
 button,input{font:inherit;color:#222;background:white;border:1px solid #b8bbbe;border-radius:8px;min-height:41px;box-sizing:border-box;padding:7px 9px}
 button{cursor:pointer;min-width:36px;font-weight:550;justify-content:center}
 button[aria-pressed=true]{background:#202224;color:white;border-color:#202224}
 .measures{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(115px,100%),1fr));gap:8px}
 input{--km-input-height:41px;display:block;width:100%;min-width:0;margin-top:4px;font-size:16px}
</style>
