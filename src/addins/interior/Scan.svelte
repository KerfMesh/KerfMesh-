<script lang="ts">
 import {collection} from './stock'
 import {onMount} from 'svelte'
 import {requestSave,type Studio} from '../../sdk/studio'
 import type {Survey} from '../../sdk/survey'
 import {supported,trackDepth,tone,type DepthReport} from '../../sdk/depth'
 import {reconstruct,type DraftRoom,type Palette} from './reconstruct'
 import ScanItems from './ScanItems.svelte'
 import {partialAlignment} from './partial-scan'
 import {bestAlignment} from './align'
 import {mergeScan,readScan,encodeScan,turnScan} from './scan-file'
 import {placementReview} from './placement-review'
 import {download,money,precision} from './format'
 import DepthStats from './DepthStats.svelte'
 import ScanCheck from './ScanCheck.svelte'
 import RoomShell from './RoomShell.svelte'
 import ScanPlan from './ScanPlan.svelte'
 import {applyHints} from './scan-openings'
 import Tracked from './Tracked.svelte'
 import type {Design,Item} from './design'
 import Icon from './Icon.svelte'
 let {studio,doc,accept,close,item,arrange}:{studio:Studio;doc:Design;item?:Item;arrange:(p:Item)=>void;accept:(layout?:DraftRoom,palette?:Palette)=>void;close:()=>void}=$props()
 let scanFile=$state<HTMLInputElement>()
 let survey=$state.raw<Survey>(),layout=$state.raw<DraftRoom>(),palette=$state.raw<Palette>()
 let merging=$state(false),aligned=$state(false)
 const partial=$derived(merging&&layout?partialAlignment(doc,layout):undefined)
 const shown=$derived(aligned&&partial?partial.layout:layout)
 function toggleAlignment(){aligned=!aligned;replacements=[]}
 function toggleMerge(){merging=!merging;aligned=false;replacements=[]}
 let replacements=$state.raw<string[]>([])
 let revisions=$state.raw<{layout:DraftRoom;replacements:string[]}[]>([])
 function revise(next:DraftRoom){
  if(!layout)return
  aligned=false
  revisions=[...revisions.slice(-39),{layout,replacements}]
  replacements=[]
  layout=next;failure=''
 }
 function undoReview(){
  const previous=revisions.at(-1)
  if(!previous)return
  aligned=false;layout=previous.layout;replacements=previous.replacements;revisions=revisions.slice(0,-1);failure=''
 }
 let candidate=$state.raw<Item>()
 const result=$derived.by(()=>{
  if(!shown)return
  try{
   if(merging){
    if(partial&&!aligned)return {error:'Review the suggested partial alignment first.'}
    const merged=mergeScan(doc,shown,replacements)
    if(!merged.added.length&&!merged.updated.length)return {error:'No new items fit. Check alignment and remove duplicates.'}
    return {draft:merged,added:merged.added.length,updated:merged.updated.length}
   }
   if(shown.room.depth>9||shown.room.width>10)return {error:'Rotate the plan to fit the supported room size.'}
   return {draft:applyHints(doc,shown),added:shown.parts.length}
  }catch(e){return {error:(e as Error).message}}
 })
 async function loadScan(){
  const file=scanFile!.files?.[0]
  scanFile!.value=''
  if(!file)return
  try{
   if(file.size>60000)throw Error()
   await collection()
   const content=await file.text()
   if(!dialog.open||mode!=='intro'||session)return
   layout=readScan(doc,content);back()
  }catch{failure='Select a valid .kms scan in metres, up to 60 KB.'}
 }
 let dialog:HTMLDialogElement,overlay:HTMLDivElement,video:HTMLVideoElement
 let capable=$state<boolean>(),available=$state(false)
 let mode=$state<'intro'|'depth'|'colour'|'review'>('intro')
 let stats=$state.raw<DepthReport>()
 let collecting=$state(false)
 let failure=$state(''),hint=$state(''),count=$state(0),wall=$state(''),running=$state(false)
 let session:AbortController|undefined
 const surface=$derived(wall?'floor':'wall')
 function stop(){
  session?.abort();session=undefined;running=false;collecting=false
  if(video)video.srcObject=null
 }
 function back(){
  if(mode==='depth'&&!layout)stats=undefined
  stop();failure='';mode=layout||palette?'review':'intro'
 }
 function restart(){
  merging=aligned=false;replacements=[];revisions=[];stats=layout=palette=survey=undefined;back()
 }
 async function scan(){
  if(!studio.depth||session)return
  stats=undefined;mode='depth';survey=undefined;failure='';hint='Starting tracking…'
  const ctl=session=new AbortController()
  try{
   await trackDepth(studio.depth,overlay,ctl.signal,v=>{if(!ctl.signal.aborted)survey=v},s=>{if(!ctl.signal.aborted)hint=s},r=>{if(!ctl.signal.aborted)stats=r})
   if(!ctl.signal.aborted){back();failure='Scan ended. Start again for a complete room.'}
  }catch(e){
   if(ctl.signal.aborted)return
   back()
   failure=(e as Error).name==='NotAllowedError'?'Access denied. Allow AR in browser settings or use manual dimensions.':
    'Depth scan unavailable or interrupted. Try again on a depth-enabled device, or scan colours and enter dimensions manually.'
  }
 }
 function review(){
  if(!survey?.room)return
  try{layout=reconstruct(doc,survey);back()}catch(e){failure=(e as Error).message}
 }
 async function colours(){
  if(!studio.camera)return
  failure=wall='';mode='colour';count=0
  const ctl=session=new AbortController()
  const failed=()=>{
   if(ctl.signal.aborted)return
   back();failure='Camera unavailable. Check camera permission or use manual editing.'
  }
  try{
   const stream=await studio.camera(ctl.signal)
   if(ctl.signal.aborted)return
   stream.getVideoTracks()[0]?.addEventListener('ended',failed,{signal:ctl.signal})
   video.srcObject=stream
   await video.play()
   if(!ctl.signal.aborted)running=true
  }catch{failed()}
 }
 function sample(){
  const ctl=session
  if(!ctl||!running||collecting)return
  collecting=true
  const tile=document.createElement('canvas')
  tile.width=tile.height=12
  const ctx=tile.getContext('2d',{willReadFrequently:true})
  if(!ctx){back();failure='Unable to sample colours on this device.';return}
  const batch=new Uint8ClampedArray(12*12*4*18)
  let tries=0
  hint='Sweep slowly over the '+surface
  const timer=setInterval(()=>{
   if(ctl.signal.aborted)return
   if(++tries>80){clearInterval(timer);collecting=false;count=0;failure='Use even lighting and try again.';return}
   const w=video.videoWidth,h=video.videoHeight
   if(!w||!h||video.readyState<2)return
   ctx.drawImage(video,w*.35,h*.35,w*.3,h*.3,0,0,12,12)
   const pixels=ctx.getImageData(0,0,12,12).data
   if(!tone(pixels)){hint='Adjust lighting and keep sweeping';return}
   batch.set(pixels,count*pixels.length)
   count++
   if(count<18)return
   clearInterval(timer);collecting=false;count=0
   const value=tone(batch)
   if(!value){failure='Try again in even light.';return}
   if(!wall)wall=value
   else{palette={wallTone:wall,floorTone:value};back()}
  },140)
  failure=''
  ctl.signal.addEventListener('abort',()=>clearInterval(timer),{once:true})
 }
 function apply(){
  try{if(!result?.error)accept(result?.draft,palette)}catch(e){failure=(e as Error).message}
 }
 onMount(()=>{
  dialog.showModal()
  available=!!studio.camera&&!!navigator.mediaDevices?.getUserMedia
  void supported().then(v=>capable=v&&!!studio.depth)
  const hide=()=>{if(document.hidden&&session)back()}
  const leave=()=>back()
  document.addEventListener('visibilitychange',hide)
  window.addEventListener('pagehide',leave)
  return ()=>{
   document.removeEventListener('visibilitychange',hide)
   window.removeEventListener('pagehide',leave)
   stop();dialog.close()
  }
 })
</script>
<dialog bind:this={dialog} onclose={close} aria-label="Scan room">
 <div bind:this={overlay} class="scanOverlay">
  <div class="scanBody">
   <div class="scanTop"><strong><Icon name="camera"/> {item?'AR placement':mode==='review'?'Review scan':'Scan room'}</strong><button onclick={close}>Close</button></div>
   {#if item}
    {#if candidate}
     {const review=$derived(placementReview(doc,candidate))}
     <h3>{item.kind} · {candidate.rotation}°</h3>
     <p>{candidate.existing?'Existing · excluded from purchases':'Proposed purchase'} · {candidate.width} × {candidate.depth} × {candidate.height} m</p>
     <p>Nearest clearance {precision(review.gap*1000)} mm to {review.label}. Room estimate {money(review.total)}. Only modelled obstacles are checked.</p>
     <p>Check the real space before moving anything. Confirm placement, then open Physics for the selected component.</p>
     <p>Centre {candidate.x} m from the left and {candidate.z} m from the back. Check the preview before placing.</p>
     <div class="row"><button onclick={()=>candidate=undefined}>Retry</button>
      <button class="solid" onclick={()=>{try{arrange(candidate!)}catch(e){failure=(e as Error).message}}}>Preview position</button></div>
    {:else if capable&&studio.tracker}
     <Tracked tracker={studio.tracker} {doc} {item} place={p=>candidate=p}/>
    {:else}<p>{capable===undefined?'Checking AR support…':'AR unavailable. Drag the item in Plan view instead.'}</p>{/if}
   {:else if mode==='intro'}
    <div class="illustration">
     <svg viewBox="0 0 320 130" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round">
      <path d="M52 80V32L155 9 266 35V83L164 119Z" fill="#fefefe"/>
      <path d="M52 80L155 53 266 83M155 9V53M86 92L190 63M123 104L227 73M86 71L200 106M119 62L234 94" stroke="#c5c5bf"/>
      <path d="M112 61V38L136 32V54L158 60V82M112 61L134 68V90M112 61V82M134 68L158 60 136 54Z" stroke-width="2"/>
      <path d="M79 53Q161 23 240 54M89 62Q161 35 230 63M66 43Q161 10 253 44" stroke="#807e76" stroke-dasharray="3 4"/>
      <path d="M34 36V15H55M265 15H286V36M34 94V115H55M265 115H286V94" stroke-width="2"/>
     </svg>
    </div>
    {#if capable===undefined}<p role="status">Checking AR support…</p>
    {:else if capable}
     <h3>Start near the centre</h3>
     <p>Face the longest wall. Sweep slowly across the floor, all four walls and the ceiling. Look around furniture from several angles. Keep your path clear.</p>
     <p>Requires tracked depth. Review approximate room dimensions and suggested objects before replacing your layout.</p>
     <small>Tracking stays on this device. Saving a scan shares room geometry and measurement times. Verify sizes manually.</small>
     <button class="solid" onclick={scan}>Start room scan</button>
    {:else}
     <h3>Depth scanning unavailable</h3>
     <p>This browser can’t start tracked AR. Automatic walls and furniture need a compatible phone with WebXR depth. You can still enter dimensions in Design.</p>
    {/if}
    {#if capable&&studio.tracker}
     <Tracked tracker={studio.tracker} {doc} room={value=>{layout=value;back()}}/>
    {/if}
    <RoomShell {doc} {accept}/>
    <input hidden type="file" accept=".kms" bind:this={scanFile} onchange={loadScan}/>
    <button class="full" onclick={()=>scanFile?.click()}>Import scan (.kms)</button>
    {#if available}<button class="full"  onclick={colours}>Scan wall and floor colours</button>
    {:else if !capable}<p>Live camera access is unavailable here.</p>{/if}
    <small>Processed on this device. No audio, uploads or saved video.</small>
    <ScanCheck {doc}/>
   {:else if mode==='depth'}
    <p role="status">{hint}</p>
    <div class="row"><b>Floor {survey?.floor?'✓':'—'}</b><b>Walls {survey?.walls??0}/4</b><b>Ceiling {survey?.ceiling?'✓':'—'}</b></div>
    {#if survey?.coverage}
     <div class="row">{#each survey.coverage as w}<small>{w.face} {Math.round(w.coverage*100)}%</small>{/each}</div>
     <small>Sampled wall area · sweep low coverage walls again. This does not measure accuracy.</small>
    {/if}
    {#if survey?.guidance}<p role="status">{survey.guidance}</p>
    {:else if survey?.room}<p>{survey.room.objects.length} possible objects · Keep scanning to improve coverage.</p>
    {:else if survey?.walls===4&&survey.floor&&survey.ceiling}<p>Check coverage. Supported rooms span 2–10 m wide, 2–9 m deep and 2.1–5 m high.</p>{/if}
    <div class="row"><button onclick={back}>Cancel</button><button class="solid" disabled={!survey?.room} onclick={review}>Review scan</button></div>
   {:else if mode==='review'}
    {#if layout}
     {const r=$derived(layout.room)}
     <h3>≈ {r.width} × {r.depth} × {r.height} m</h3>
     {#if stats}<DepthStats report={stats}/>{/if}
     <ScanPlan layout={shown!} {doc} {palette} {merging} {replacements} draft={result?.draft} {revise}/>
     <div class="row">
      {#if merging}
       {const turn=$derived(bestAlignment(doc,layout))}
       {#if turn}<button onclick={()=>revise(turn.layout)}>Align {turn.matches} matching items · {turn.degrees}°</button>{/if}
      {/if}
      <button disabled={aligned} onclick={()=>revise(turnScan(layout!))}>Rotate 90°</button>
      <button disabled={!revisions.length||aligned} onclick={undoReview}>Undo review</button>
      <button disabled={!merging&&!layout.parts.length} aria-pressed={merging} onclick={toggleMerge}>{merging?'Replace layout':'Merge items'}</button>
      <button disabled={r.depth>9||aligned} onclick={()=>requestSave(studio,()=>{try{download('Room.kms',encodeScan(doc,layout!))}catch{failure='Cannot export this orientation.'}})}>Save scan</button>
     </div>
     {#if partial}
      <p>Partial scan · {partial.count} matching items · Turn {partial.degrees}° · Offset X {partial.xMm} mm, Z {partial.zMm} mm · Largest mismatch {partial.residualMm} mm. Verify the matches before applying.</p>
      <button aria-pressed={aligned} onclick={toggleAlignment}>{aligned?'Undo alignment':'Preview partial alignment'}</button>
     {/if}
     {#if result?.error}<p role="alert">{result.error}</p>{/if}
     {#if merging}<p>{aligned?'Using matching items. The room stays unchanged.':'Align the back-left corners.'} Blue shows current items. Orange items are skipped. Green items update existing measurements. Add {result?.added??0} and update {result?.updated??0}.</p>{/if}
     <ScanItems {doc} {layout} shown={shown!} {merging} bind:replacements {revise} fail={()=>failure='Dimensions do not fit that component type.'}/>
     {#if layout.skipped}<p>{layout.skipped} conflicting or unsupported shapes excluded.</p>{/if}
     <p>{merging?'Keep existing edits.':'Replaces this layout.'} Furniture labels are tentative. Objects are editable and marked existing. Check dimensions and orientation. Review openings or add them manually. Finishes and rates are placeholders. Undo restores the previous layout.</p>
     {#if available&&!palette}<button class="full" onclick={colours}>Scan wall and floor colours</button>{/if}
    {:else}<p>Keep the current room and furniture. Only surface colours will change.</p>{/if}
    {#if palette}
     <div class="row"><span><i style:background={palette.wallTone}></i>Wall</span><span><i style:background={palette.floorTone}></i>Floor</span></div>
     <small>Lighting affects colour. Materials and rates stay unchanged.</small>
    {/if}
    <div class="row"><button onclick={restart}>Start over</button><button class="solid" disabled={!!result?.error} onclick={apply}>{merging?'Apply merge':layout?'Create room':'Apply colours'}</button></div>
   {/if}
   <div hidden={mode!=='colour'}>
    <p role="status">{!running?'Waiting for live camera…':collecting?hint:'Aim the centre at a clear area of the '+surface+'.'}</p>
    <div class="live"><video muted playsinline bind:this={video}></video><div></div></div>
    <progress value={count} max="18"></progress>
    <div class="row"><button onclick={back}>Cancel</button><button class="solid" disabled={!running||collecting} onclick={sample}>Scan {surface} colour</button></div>
   </div>
   {#if failure}<p role="alert">{failure}</p>{/if}
  </div>
 </div>
</dialog>
<style>
 dialog{width:min(460px,94vw);max-width:94vw;max-height:94dvh;background:white;color:#202022;padding:0;border:0;border-radius:17px;overscroll-behavior:contain}
 dialog::backdrop{background:#121212a8}
 .scanBody{padding:20px;display:block}
 .scanTop,.row,strong{display:flex;align-items:center;justify-content:space-between;gap:9px}
 strong{font-size:18px;letter-spacing:-.4px}
 .row{flex-wrap:wrap;margin-top:10px;font-size:13px}
 dialog button{justify-content:center;border:1px solid #d7d7d7;min-height:40px;padding:8px 13px;flex-shrink:0}
 .full,.solid{width:100%;margin:6px 0}
 .row .solid{width:auto;flex:1}
 dialog button.solid,dialog button.solid:hover:enabled{background:#19191a;color:white}
 .illustration{margin:14px 0;background:#f5f5f2;border-radius:10px;padding:8px}
 svg{display:block;width:100%;max-height:22dvh}
 h3{font-size:16px;margin:16px 0 8px}
 p{line-height:1.5;color:#474749;margin:9px 0}
 small{display:block;color:#606064;margin-top:9px}
 .scanOverlay:xr-overlay{display:flex;align-items:flex-end;justify-content:center;background:transparent;max-width:100vw;max-height:100dvh}

 .scanOverlay:xr-overlay .scanBody{width:min(96vw,460px);background:#fffffff2;border-radius:16px}
 .live{position:relative;display:grid;place-items:center;background:#111;width:fit-content;max-width:100%;margin:auto}
 video{display:block;max-width:100%;max-height:44dvh}
 .live div{position:absolute;width:30%;height:30%;border:2px solid white;outline:1px solid #1118}
 progress{width:100%;accent-color:#19191a;height:6px}
 i{display:inline-block;height:24px;width:32px;border:1px solid #0003;border-radius:5px;vertical-align:middle;margin-right:7px}
 [role=alert]{color:#963718}
</style>
