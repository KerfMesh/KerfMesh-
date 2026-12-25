<script lang="ts">
 import {onMount,onDestroy,type Snippet} from 'svelte'
 import {cameraHelp,hostBlocksCamera,previewVideo,type CameraProvider} from '../capture'
 let {camera,autoStart,appLink,children,onVideo,tools}:{onVideo:(v?:HTMLVideoElement)=>void;tools:Snippet;children:Snippet;camera?:CameraProvider;autoStart:boolean;appLink:string}=$props()
 let video:HTMLVideoElement
 let take=$state<HTMLInputElement>(),choose=$state<HTMLInputElement>()
 let request:AbortController|undefined
 let phase=$state<'paused'|'opening'|'live'|'play'|'failed'>('paused')
 let message=$state(''),photo=$state(''),copy=$state('')
 let attempt=0
 const planner=$derived(new URL(appLink,location.origin).href)
 function release(){
  onVideo()
  request?.abort();request=undefined
 }
 function stop(note='Camera paused.'){
  release();phase='paused';message=note
 }
 function failed(error:unknown){
  release();phase='failed';message=cameraHelp(error,hostBlocksCamera(document))
 }
 function clearPhoto(){
  if(photo)URL.revokeObjectURL(photo)
  photo=''
 }
 function playing(){
  clearPhoto();phase='live';message='';onVideo(video)
 }
 async function start(){
  if(document.hidden)return
  attempt++;release();copy=''
  if(!camera){failed({name:'NotSupportedError'});return}
  const ctl=request=new AbortController()
  phase='opening';message='Allow camera access when prompted. No AR needed.'
  try{
   await previewVideo(camera,video,ctl.signal,()=>failed({name:'NotReadableError'}))
   if(request===ctl)playing()
  }catch(error){
   if(request!==ctl)return
   if(video.srcObject&&(error as Error)?.name==='NotAllowedError'){
    phase='play';message='Camera connected. Tap Play video to start the preview.'
   }else failed(error)
  }
 }
 async function resume(){
  const ctl=request
  if(!ctl)return
  phase='opening'
  try{await video.play();if(request===ctl)playing()}
  catch{if(request===ctl)failed(new Error())}
 }
 async function loadPhoto(input:HTMLInputElement){
  const file=input.files?.[0]
  input.value=''
  if(!file)return
  stop('Opening photo…')
  const current=++attempt
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>20*1024*1024){
   message='Choose a JPG, PNG or WebP up to 20 MB.';return
  }
  const url=URL.createObjectURL(file)
  try{
   const image=new Image()
   image.src=url
   await image.decode()
   if(current!==attempt)return
   clearPhoto();photo=url;message=''
  }catch{
   if(current===attempt)message='Could not open this photo. Try a different image.'
  }finally{if(photo!==url)URL.revokeObjectURL(url)}
 }
 async function copyLink(){
  try{await navigator.clipboard.writeText(planner);copy='Link copied. Paste it into Chrome or Safari.'}
  catch{copy=planner}
 }
 function hide(){if(document.hidden&&request)stop()}
 function leave(){if(request)stop()}
 onMount(()=>{
  if(autoStart)void start()
 })
 onDestroy(()=>{attempt++;release();clearPhoto()})
</script>
<svelte:document onvisibilitychange={hide}/>
<svelte:window onpagehide={leave}/>
<div class="cameraControls">
 <div class="cameraHeader">
  <b>{phase==='live'?'Live camera':photo?'Room photo':'Normal camera'} · Manual</b>
  {#if phase==='play'}<button class="cameraPrimary" onclick={resume}>Play video</button>{/if}
  {#if phase==='opening'||phase==='live'||phase==='play'}
   <button onclick={()=>stop()}>Stop camera</button>
  {:else}
   <button class="cameraPrimary" onclick={start}>{phase==='failed'?'Retry camera':'Start camera'}</button>
  {/if}
 </div>
 {#if phase==='live'}{@render tools()}{/if}
 {#if message}<div role="status">{message}</div>{/if}
 {#if phase==='failed'}
  <div class="cameraHelp">
   <b>Using an in-app browser?</b>
   <div>Save your drawing first. The link opens the planner without your edits. If video stays blocked, copy the link into Chrome or Safari.</div>
   <div class="cameraChoices">
    <a href={planner} target="_blank" rel="noopener noreferrer">Open in new tab</a>
    <button onclick={copyLink}>Copy link</button>
   </div>
   {#if copy}<div class="copyResult" role="status">{copy}</div>{/if}
  </div>
 {/if}
 {#if phase!=='live'&&phase!=='play'}
  <input hidden type="file" accept="image/*" capture="environment" bind:this={take} onchange={e=>loadPhoto(e.currentTarget)}/>
  <input hidden type="file" accept="image/jpeg,image/png,image/webp" bind:this={choose} onchange={e=>loadPhoto(e.currentTarget)}/>
  <div class="cameraChoices">
   <button onclick={()=>take?.click()}>Take photo</button>
   <button onclick={()=>choose?.click()}>Choose photo</button>
   {#if photo}<button onclick={()=>{attempt++;clearPhoto()}}>Remove photo</button>{/if}
  </div>
  <div class="photoNote">Align the 3D model on a photo without live video. The photo stays on this device and is excluded from the drawing.</div>
 {/if}
</div>
<div class="cameraStage">
<video muted playsinline class={{visible:phase==='live'}} bind:this={video}></video>
{#if photo}<img src={photo} alt="Room used for manual placement"/>{/if}
{@render children()}
</div>
<style>
 .cameraStage{position:relative;overflow:hidden;background:#343638;border-radius:12px;height:clamp(215px,40svh,430px)}
 video,img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;border-radius:12px}
 video{opacity:0}
 video.visible{opacity:1}
 .cameraControls,.cameraHelp{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;font:13px/1.45 system-ui;letter-spacing:normal;overflow-wrap:anywhere}
 .cameraHeader,.cameraChoices{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
 .cameraHeader b{flex:1 1 130px}
 .cameraControls input[hidden]{display:none}
 .cameraControls :is(button,a){min-height:44px;min-width:0;box-sizing:border-box;display:flex;align-items:center;justify-content:center;white-space:normal;overflow-wrap:anywhere;text-align:center;text-decoration:none;font:600 13px/1.35 system-ui;padding:8px;border:1px solid #b8bbbe;border-radius:8px;background:white;color:#192526;cursor:pointer}
 .cameraChoices :is(button,a){flex:1 1 118px;align-self:stretch}
 .cameraControls .cameraPrimary,.cameraControls .cameraPrimary:hover:enabled{background:#182123;color:white;border-color:#182123}
 .cameraControls :is(button,a):hover{background:#e6eeec}
 .cameraHelp{background:#eff4f3;border-radius:10px;padding:10px;gap:6px}
 .copyResult{user-select:text}
 .photoNote{font:12px/1.45 system-ui;color:#495253}
</style>
