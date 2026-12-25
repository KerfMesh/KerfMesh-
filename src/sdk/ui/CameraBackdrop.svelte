<script lang="ts">
 import {onMount,onDestroy,type Snippet} from 'svelte'
 import {cameraHelp,previewVideo,type CameraProvider} from '../capture'
 let {camera,autoStart,appLink,children,onVideo,tools}:{onVideo:(v?:HTMLVideoElement)=>void;tools:Snippet;children:Snippet;camera?:CameraProvider;autoStart:boolean;appLink:string}=$props()
 let video:HTMLVideoElement
 let take=$state<HTMLInputElement>(),choose=$state<HTMLInputElement>()
 let request:AbortController|undefined
 let phase=$state<'paused'|'opening'|'live'|'play'|'failed'>('paused')
 let message=$state(''),photo=$state(''),copy=$state('')
 let attempt=0
 function release(){
  onVideo()
  request?.abort();request=undefined
 }
 function stop(note='Camera paused.'){
  release();phase='paused';message=note
 }
 function failed(error:unknown){
  release();phase='failed';message=cameraHelp(error)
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
  const url=new URL(appLink,location.origin).href
  try{await navigator.clipboard.writeText(url);copy='Link copied. Paste it into your browser.'}
  catch{copy=url}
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
<div class="actions">
 <b>{phase==='live'?'Live camera':photo?'Room photo':'Normal camera'} · Manual</b>
 {#if phase==='play'}<button class="primary" onclick={resume}>Play video</button>{/if}
 {#if phase==='opening'||phase==='live'||phase==='play'}
  <button onclick={()=>stop()}>Stop camera</button>
 {:else}
  <button class="primary" onclick={start}>{phase==='failed'?'Retry camera':'Start camera'}</button>
 {/if}
</div>
{#if phase==='live'}{@render tools()}{/if}
{#if message}<div role="status">{message}</div>{/if}
{#if phase==='failed'}
 <div class="help">
  If you opened this inside an app, open the link in Chrome or Safari. Save your drawing before switching. The link opens the planner only.
  <button onclick={copyLink}>Copy link</button>
  {#if copy}<div role="status">{copy}</div>{/if}
 </div>
{/if}
{#if phase!=='live'&&phase!=='play'}
 <div class="actions">
  <input hidden type="file" accept="image/*" capture="environment" bind:this={take} onchange={e=>loadPhoto(e.currentTarget)}/>
  <input hidden type="file" accept="image/jpeg,image/png,image/webp" bind:this={choose} onchange={e=>loadPhoto(e.currentTarget)}/>
  <button onclick={()=>take?.click()}>Take photo</button>
  <button onclick={()=>choose?.click()}>Choose photo</button>
  {#if photo}<button onclick={()=>{attempt++;clearPhoto()}}>Remove photo</button>{/if}
 </div>
 <small>Place the 3D model over a still photo. The photo stays on this device and is left out of the drawing.</small>
{/if}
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
 .actions{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
 b{margin-right:auto}
 button{font:inherit;font-weight:550;min-height:42px;padding:7px 10px;border:1px solid #b8bbbe;border-radius:8px;background:white;color:#222;cursor:pointer}
 button.primary{background:#182123;color:white;border-color:#182123}
 .help{background:#f0f5f4;border-radius:8px;padding:9px;overflow-wrap:anywhere}
 .help button{margin-top:5px;display:block}
 small{font-size:12px;color:#535d60}
</style>
