<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import Repeat from './Repeat.svelte'
 import {referenceCheck,type Mark} from './repeat'
 import {download} from './format'
 import Tracked from './Tracked.svelte'
 import type {Tracker,segment} from '../../sdk/tracking'
 import type {Design} from './design'
 import {onMount} from 'svelte'
 import {ruler,type Observation,type Pixel,type CameraProvider} from '../../sdk/capture'
 import type {Field} from '../../sdk/studio'
 let {camera,tracker,doc,title,targets,reference,current,accept,close}:{
   tracker?:Tracker;doc:Design;camera?:CameraProvider;title:string;targets:Field[];reference:Field
   current:(id:string)=>number;accept:(id:string,reading:Observation)=>void;close:()=>void
 }=$props()
 let detail=$state.raw<ReturnType<typeof segment>>()
 let tracked=$state.raw<Observation>(),first=$state.raw<Mark>()
 let connecting=$state(false)
 let dialog:HTMLDialogElement,video:HTMLVideoElement,frame:HTMLCanvasElement
 let session:AbortController|undefined
 let chosen=$state(''),lengthMm=$state<number>(),failure=$state(''),pending=$state(false),live=$state(false)
 let image=$state.raw<{width:number;height:number;source:Observation['source'];at:number}>()
 let points=$state.raw<Pixel[]>([])
 let cursor=$state({x:.5,y:.5}),keyboard=$state(false)
 const field=$derived(targets.find(f=>f.id===chosen)??targets[0])
 const prompts=['Tap the start of the known length','Tap the end of the known length','Tap the start of the distance to measure','Tap the end of the distance to measure','Review your estimate']
 const result=$derived.by(()=>{
   if(!image||points.length!==4)return
   if(!Number.isInteger(lengthMm))return {error:'Enter the reference in whole millimetres.'}
   try{
     const metres=ruler(points,image.width,image.height,(lengthMm??0)/1000)
     const error=metres<field.min!||metres>field.max!?'Outside the allowed range of '+field.min+'–'+field.max+' m.':''
     return {metres,error}
   }catch(e){return {error:(e as Error).message}}
 })
 const candidate=$derived.by(():Mark|undefined=>{
   if(tracked)return {target:field.id,reading:tracked,detail}
   if(!image||!lengthMm||!result?.metres||result.error)return
   return {target:field.id,reading:{source:image.source,at:image.at,referenceM:lengthMm/1000,
    metres:result.metres,quality:'approximate',uncertaintyM:null}}
 })
 function again(){
  tracked=detail=undefined
  reset()
 }
 function release(){
   session?.abort();session=undefined
   video.srcObject=null;connecting=pending=live=false
 }
 function reset(){
   release();image=undefined;points=[];failure='';frame.width=frame.height=1
   cursor={x:.5,y:.5};keyboard=false
 }
 function fail(message:string){reset();failure=message}
 async function start(){
   if(!camera)return
   reset();pending=true
   const request=session=new AbortController()
   try{
     const stream=await camera(request.signal)
     if(request.signal.aborted)return
     stream.getVideoTracks()[0]?.addEventListener('ended',()=>fail('Camera stopped. Try again.'),{signal:request.signal})
     connecting=true
     video.srcObject=stream
     await video.play()
     if(!request.signal.aborted){live=true;pending=false}
   }catch(e){
     if(!request.signal.aborted)fail((e as Error).name==='NotAllowedError'?
       'Camera access denied. Enter the dimension manually.':
       'Camera unavailable. Enter the dimension manually.')
   }
 }
 function freeze(src:HTMLVideoElement,w:number,h:number,source:Observation['source']){
   if(!w||!h)throw Error('No frame')
   const scale=Math.min(1,2048/Math.max(w,h))
   frame.width=Math.max(1,Math.round(w*scale));frame.height=Math.max(1,Math.round(h*scale))
   frame.getContext('2d')!.drawImage(src,0,0,frame.width,frame.height)
   image={width:frame.width,height:frame.height,source,at:Date.now()}
   release()
 }
 function snap(){
   try{freeze(video,video.videoWidth,video.videoHeight,'Camera')}
   catch{fail('Could not capture a frame. Please retry.')}
 }
 function mark(x:number,y:number){
   if(!image||points.length>=4)return
   points=[...points,{x:x*image.width,y:y*image.height}]
   failure=''
 }
 function pick(e:MouseEvent){
   if(!e.detail){mark(cursor.x,cursor.y);return}
   const b=(e.currentTarget as HTMLElement).getBoundingClientRect()
   keyboard=false;mark((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height)
 }
 function nudge(e:KeyboardEvent){
   if(!e.key.startsWith('Arrow'))return
   e.preventDefault();keyboard=true
   const step=e.shiftKey ? .05 : .005
   const axis=e.key==='ArrowLeft'||e.key==='ArrowRight'?'x':'y'
   cursor[axis]=Math.max(0,Math.min(1,cursor[axis]+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-step:step)))
 }
 function apply(){
   if(!candidate)return
   try{accept(field.id,candidate.reading)}catch(e){failure=(e as Error).message}
 }
 onMount(()=>{
   dialog.showModal()
   const hide=()=>{if(document.hidden&&session)reset()}
   const leave=()=>reset()
   document.addEventListener('visibilitychange',hide)
   window.addEventListener('pagehide',leave)
   return ()=>{
     document.removeEventListener('visibilitychange',hide)
     window.removeEventListener('pagehide',leave)
     reset();dialog.close()
   }
 })
</script>
<dialog bind:this={dialog} aria-label="Camera ruler" onclose={close}>
 <div class="rulerTop"><strong>Camera ruler</strong><button onclick={close}>Close</button></div>
 <p>{title} · {field.label} currently {current(field.id)} m</p>
 <div class="targets">
  {#each targets as f}
   <button aria-pressed={field.id===f.id} onclick={()=>{chosen=f.id;failure='';tracked=detail=first=undefined}}>{f.label}</button>
  {/each}
 </div>
 {#if tracker&&navigator.xr&&!image&&!live&&!pending}
  {#if tracked}
   <p>Approximate {field.label.toLowerCase()} · {tracked.metres} m. Verify the tracked measurement with a tape.</p>
   {#if detail}
    <p>Horizontal {detail.horizontal.toFixed(3)} m · Rise {detail.rise.toFixed(3)} m<br/>
     Start / end spread {detail.startMm??'—'} / {detail.endMm??'—'} mm. Each uses five samples. Actual accuracy is unknown.</p>
   {/if}
   <div class="actions">
    <button onclick={()=>{tracked=undefined;failure=''}}>Measure again</button>
    <button class="solid" onclick={apply}>Apply to {field.label}</button>
   </div>
  {:else}
   <Tracked {tracker} {doc} distance={(value,stats)=>{tracked=value;detail=stats;failure=''}}/>
  {/if}
 {/if}
 {#if candidate}
  {const check=$derived(referenceCheck(doc,candidate))}
  {#if check}
   <section aria-label="Independent dimension check">
    <strong>{check.reference} comparison · {check.signedErrorMm} mm difference</strong>
    <p>Confirm you measured the same endpoints. Absolute difference plus declared margin · {check.errorPlusMarginMm===null?'unknown':check.errorPlusMarginMm+' mm'}. {check.basis}</p>
    <button onclick={()=>download('Ruler-check.json',JSON.stringify(check,null,2))}>Export errors only</button>
   </section>
  {/if}
 {/if}
 <div hidden={!!tracked}>
 <p>Face the surface straight on. Keep the reference and both ends of the measurement on the same flat surface.</p>
 <div class="measure">{reference.label}
  <Quantity name={reference.label} unit="mm" bind:value={lengthMm}>
   <input aria-label={reference.label+' (mm)'} type="text" role="spinbutton" inputmode="numeric" min={reference.min} max={reference.max} step={reference.step}
   placeholder="e.g. 1000"  oninput={()=>failure=''}/>
  </Quantity>
 </div>
 {#if lengthMm===undefined}
  <button class="reuse" onclick={()=>lengthMm=current(reference.id)}>Use room reference · {current(reference.id)} mm</button>
 {/if}
 <video muted playsinline hidden={!connecting} bind:this={video}></video>
 {#if !image}
  {#if live}
   <div class="actions"><button onclick={reset}>Stop</button><button class="solid" onclick={snap}>Pause view</button></div>
  {:else if pending}
   <div class="actions"><span role="status">Waiting for camera…</span><button onclick={reset}>Cancel</button></div>
  {:else}
   <p>Pause the live view to mark points. Frames stay on this device.</p>
   <div class="actions">
    {#if camera&&typeof navigator.mediaDevices?.getUserMedia==='function'}<button class="solid" onclick={start}>Start camera</button>{/if}
   </div>
   {#if !camera||typeof navigator.mediaDevices?.getUserMedia!=='function'}<p>Camera unavailable. Use manual dimensions.</p>{/if}
  {/if}
 {:else}
  <p role="status"><b>{prompts[points.length]}</b> · {points.length}/4</p>
 {/if}
 <button class="photo" hidden={!image} aria-label="Mark image points with a tap, or arrow keys and Enter"
    onclick={pick} onkeydown={nudge}>
  <canvas bind:this={frame}></canvas>
  {#if image}
   <svg viewBox={'0 0 '+image.width+' '+image.height} aria-hidden="true">
    {#each [0,2] as j}
     {#if points[j+1]}
      <line x1={points[j].x} y1={points[j].y} x2={points[j+1].x} y2={points[j+1].y}
       stroke={j===0?'#ffda69':'#64eeff'} stroke-width="3" vector-effect="non-scaling-stroke"/>
     {/if}
    {/each}
   </svg>
   {#each points as p,i}
    <i class={{target:i>1}} style:left={p.x/image.width*100+'%'} style:top={p.y/image.height*100+'%'}>{i+1}</i>
   {/each}
   {#if keyboard&&points.length<4}<i style:left={cursor.x*100+'%'} style:top={cursor.y*100+'%'}>+</i>{/if}
  {/if}
 </button>
 {#if image}
  <div class="actions">
   <button onclick={reset}>Resume</button>
   <button disabled={points.length<3} onclick={()=>{points=points.slice(0,2);failure=''}}>Keep scale</button>
   <button disabled={!points.length} onclick={()=>{points=points.slice(0,-1);failure=''}}>Undo point</button>
  </div>
  {#if result}
   {#if result.metres!==undefined}
    <strong>{field.label} ≈ {result.metres.toFixed(2)} m</strong>
    <p>Approximate only. Perspective can distort distances. Verify with a tape before relying on this value.</p>
   {/if}
   {#if result.error}<p role="alert">{result.error}</p>
   {:else}<button class="solid" onclick={apply}>Apply {field.label.toLowerCase()} to {title}</button>{/if}
  {/if}
 {/if}
 </div>
 <Repeat bind:first current={candidate} {again}/>
 {#if failure}<p role="alert">{failure}</p>{/if}
</dialog>
<style>
 dialog{width:min(580px,96vw);max-width:96vw;max-height:94dvh;padding:16px;border:1px solid #ccc;border-radius:16px;background:white;color:#202022;overscroll-behavior:contain}
 dialog::backdrop{background:#121212a8}
 strong{font-size:18px;letter-spacing:-.4px}
 .rulerTop,.actions,.measure{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
 p{font-size:14px;line-height:1.4;margin:10px 0;color:#424244}
 .targets{display:flex;gap:5px;flex-wrap:wrap}
 dialog button,dialog input{border:1px solid #ccc;min-height:40px;padding:8px 10px;font-size:14px}
 .measure :global(.km-value){width:155px}
 dialog input{font-size:16px;min-height:44px}
 dialog button.solid,dialog button[aria-pressed=true],dialog button.solid:hover:enabled{background:#19191a;color:white}
 dialog button.reuse{margin-top:6px}
 video{width:100%;max-height:44dvh;background:#19191a;border-radius:8px;margin-top:10px}
 dialog button.photo[hidden]{display:none}
 dialog button.photo{width:fit-content;position:relative;padding:0;display:block;min-height:0;max-width:100%;margin:auto;cursor:crosshair;border:none;touch-action:manipulation}
 dialog button.photo canvas{position:static;display:block;width:auto;height:auto;max-width:min(100%,calc(96vw - 36px));max-height:44dvh;filter:none;pointer-events:none}
 svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;filter:drop-shadow(0 1px 1px #111)}
 i{position:absolute;transform:translate(-50%,-50%);background:#ffda69;color:black;border:1px solid black;border-radius:50%;width:18px;height:18px;display:grid;place-items:center;font:600 12px system-ui;pointer-events:none}
 i.target{background:#64eeff}
 .actions{margin:10px 0}
 dialog p[role=alert]{color:#963a12;font-weight:600}
 @media(max-width:360px){dialog{padding:10px}dialog button{padding:7px}}
</style>
