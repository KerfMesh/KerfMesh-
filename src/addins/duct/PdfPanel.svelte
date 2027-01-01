<script lang="ts">
 import {onDestroy,untrack} from 'svelte'
 import {pdfPage,type RasterPage} from '../../sdk/pdf-page'
 import type {V} from './model'
 import type {Changes} from '../../sdk/studio'
 import type {PlanLayer,PlanPlacement} from './plan-calibration'
 import PlanCalibration from './PlanCalibration.svelte'
 import {samplePlan} from './sample-plan'
 let {v,apply,close,active,remove}:{v:V;active:boolean;close:()=>void;remove:()=>void
  apply:(layer:PlanLayer,c:Changes)=>void}=$props()
 let picker:HTMLInputElement
 let current:AbortController|undefined,source:Blob|undefined
 let page=$state(1),turn=$state(0),busy=$state(false),issue=$state(''),sample=$state(false)
 let raster=$state.raw<RasterPage>(),image=$state('')
 let lengths=$state(untrack(()=>({planReference:v.planReference,planVerify:v.planVerify})))
 function clear(){
  current?.abort();current=undefined
  if(image)URL.revokeObjectURL(image)
  image='';raster=undefined;busy=false
 }
 onDestroy(clear)
 async function render(n:number,angle:number){
  if(!source)return
  clear()
  const token=current=new AbortController()
  issue='';busy=true;page=n;turn=angle
  try{
   const result=await pdfPage(source,n,angle,token.signal)
   if(current!==token)return
   image=URL.createObjectURL(result.blob);raster=result
  }catch(e){
   if(current===token)issue='Could not read this page. '+(e as Error).message+' Try an unlocked PDF.'
  }finally{if(current===token)busy=false}
 }
 function load(blob:Blob,demo:boolean){
  source=blob;sample=demo
  if(demo)lengths={planReference:3,planVerify:2}
  void render(1,0)
 }
 function align(place:PlanPlacement){
  if(!raster)return
  const url=URL.createObjectURL(raster.blob)
  try{apply({...place,url,page},{...lengths})}
  catch(e){URL.revokeObjectURL(url);issue=(e as Error).message}
 }
</script>
<section aria-label="Import PDF plan">
 <div class="title"><b>PDF floor plan</b><button onclick={close}>Close</button></div>
 <p>Trace a page in Plan view. It stays on this device for this session. Reimport it after reopening a project.</p>
 <div>
  <input type="file" accept="application/pdf,.pdf" hidden bind:this={picker} onchange={()=>{
   const file=picker.files?.[0];picker.value=''
   if(file)load(file,false)
  }}/>
  <button class="pick" onclick={()=>picker.click()}>Choose PDF</button>
  <button onclick={()=>load(samplePlan(),true)}>Try sample plan</button>
  {#if active}<button onclick={remove}>Remove plan</button>{/if}
 </div>
 {#if busy}
  <div role="status">Reading page {page}… <button onclick={clear}>Cancel</button></div>
 {:else if raster}
  <div>
   <button aria-label="Previous page" disabled={page===1} onclick={()=>render(page-1,turn)}>←</button>
   <b>Page {page} of {raster.pages}</b>
   <button aria-label="Next page" disabled={page===raster.pages} onclick={()=>render(page+1,turn)}>→</button>
   <button onclick={()=>render(page,(turn+90)%360)}>Rotate 90°</button>
  </div>
  {#if sample}<p>Tap the teal squares from the top left to the right (3 m), then top left to bottom (2 m). Use the first point as the corner.</p>{/if}
  {#key image}
   <PlanCalibration {image} width={raster.width} height={raster.height} roomWidth={v.width} roomDepth={v.depth}
    reference={lengths.planReference} verification={lengths.planVerify} change={(id,n)=>lengths={...lengths,[id]:n}} apply={align}/>
  {/key}
 {:else}
  <p>Up to 20 MiB and 100 pages. Use a flat, undistorted drawing with two known dimensions. Check walls and site measurements before use.</p>
 {/if}
 {#if issue}<p role="alert">{issue}</p>{/if}
</section>
<style>
 section{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;overflow-wrap:anywhere}
 div{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.title{justify-content:space-between}
 p{margin:0;color:#465659;font:14px/1.45 system-ui}p[role=alert]{color:#96380c}
 button{border:1px solid #bbc5c6;color:#132021;background:#fff;cursor:pointer;border-radius:8px;padding:7px 10px;min-height:44px;min-width:44px;font:600 14px system-ui}
 .pick{background:#182123;color:white;border-color:#182123}button:disabled{opacity:.5}
</style>
