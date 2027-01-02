<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {planGesture} from './plan-gesture'
 import {calibratePlan,onPage,pagePoint,planView,type PlanPlacement,type PlanPoint} from './plan-calibration'

 let {image,width,height,roomWidth,roomDepth,reference,verification,change,apply}:{
  image:string;width:number;height:number;roomWidth:number;roomDepth:number;reference:number;verification:number
  change:(id:string,n:number)=>void;apply:(placement:PlanPlacement)=>void
 }=$props()

 const prompts=['Tap the start of the known length.','Tap the end of the known length.',
  'Tap the start of a different known dimension.','Tap the end of the check length.',
  'Tap the back-left room corner, or reuse A.','Check the room outline. Tap to move its corner.']
 let points=$state.raw<PlanPoint[]>([]),zoom=$state(1),centre=$state.raw<PlanPoint>()
 let cursor=$state.raw<PlanPoint>(),hint=$state('')
 let screenW=$state(0),screenH=$state(0)
 const page=$derived({width,height})
 const frame=$derived({width:screenW||width,height:screenH||height})
 const view=$derived(planView(page,frame,zoom,centre??{x:width/2,y:height/2}))
 const unit=$derived(1/view.scale)
 const reading=$derived(calibratePlan(page,points,reference,verification))
 const placement=$derived(reading.placement)
 const footprint=$derived(placement&&{
  x:points[4].x,y:points[4].y,w:roomWidth*width/placement.width,h:roomDepth*height/placement.height
 })
 const phase=$derived(points.length<2?'1 · Set scale':points.length<4?'2 · Check scale':'3 · Align room')

 function mark(p:PlanPoint){
  if(!onPage(p,page)){hint='Tap inside the page.';return}
  if(reading.problem)return
  hint=''
  points=[...points.slice(0,4),p]
 }
 function reset(keep:number){
  points=points.slice(0,keep)
  hint='';cursor=undefined
  if(!keep)resize(1)
 }
 function resize(value:number){
  centre=value===1?undefined:middle()
  zoom=value
  cursor=undefined
 }
 function begin(start:PointerEvent,svg:SVGSVGElement){
  cursor=undefined
  const before=view,box=svg.getBoundingClientRect(),initial=centre
  const anchor=pagePoint(before,box,start.clientX,start.clientY)
  let dragged=false
  function move(e:PointerEvent){
   if(zoom===1||(!dragged&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<=9))return
   dragged=true
   const next=pagePoint(before,box,e.clientX,e.clientY)
   centre={x:before.x+before.width/2+anchor.x-next.x,y:before.y+before.height/2+anchor.y-next.y}
  }
  return {move,cancel:()=>centre=initial,finish(e:PointerEvent,tap:boolean){
   if(tap&&!dragged)mark(pagePoint(before,box,e.clientX,e.clientY))
  }}
 }
 function middle(){return {x:view.x+view.width/2,y:view.y+view.height/2}}
 function aim(e:KeyboardEvent){
  const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
  const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
  if(!dx&&!dy)return
  e.preventDefault()
  const p=cursor??middle(),step=(e.shiftKey?10:1)*unit
  cursor={x:Math.min(width,Math.max(0,p.x+dx*step)),y:Math.min(height,Math.max(0,p.y+dy*step))}
  if(zoom>1)centre=cursor
 }
 function confirm(){
  if(placement)apply(placement)
 }
</script>
<section aria-label="Page calibration">
 <div class="pair">
  <div class="numeric">Known length
   <Quantity name="Known length" unit="m" value={reference} commit={node=>change('planReference',node.valueAsNumber)}>
    <input aria-label="Known length (m)" type="text" role="spinbutton" inputmode="decimal" step="any" min="0.01" max="100"/>
   </Quantity>
  </div>
  <div class="numeric">Check length
   <Quantity name="Check length" unit="m" value={verification} commit={node=>change('planVerify',node.valueAsNumber)}>
    <input aria-label="Check length (m)" type="text" role="spinbutton" inputmode="decimal" step="any" min="0.01" max="100"/>
   </Quantity>
  </div>
 </div>
 <div class="bar">
  <strong>{phase}</strong>
  <div class="zoom">
   <button aria-label="Zoom out of plan" disabled={zoom===1} onclick={()=>resize(zoom/2)}>−</button>
   <button aria-label="Fit page" onclick={()=>resize(1)}>{zoom===1?'Fit':zoom+'×'}</button>
   <button aria-label="Zoom in on plan" disabled={zoom>=8} onclick={()=>resize(zoom*2)}>+</button>
  </div>
 </div>
 <p aria-live="polite">{reading.problem?'Check your entries or undo a point.':prompts[points.length]}{zoom>1?' Drag to pan.':''}</p>
 <button class="page" aria-label="Use arrow keys and Enter to mark a point" onkeydown={aim}
  onfocus={e=>{if(e.currentTarget.matches(':focus-visible'))cursor=middle()}} onblur={()=>cursor=undefined}
  onclick={e=>{if(e.detail===0)mark(cursor??middle())}}>
  <svg role="img" aria-label="Calibrate PDF plan" class={{magnified:zoom>1}} style:aspect-ratio={width+'/'+height}
   bind:clientWidth={screenW} bind:clientHeight={screenH} {@attach (svg:SVGSVGElement)=>planGesture(svg,begin)}
   viewBox={[view.x,view.y,view.width,view.height].join(' ')}>
   <image href={image} {width} {height}/>
   {#if footprint}
    <rect x={footprint.x} y={footprint.y} width={footprint.w} height={footprint.h}
     fill="#0d72511c" stroke="#0d7251" stroke-width={2*unit} stroke-dasharray={6*unit+' '+3*unit}/>
   {/if}
   {#each points as p,i}
    {const color=$derived(i<2?'#134b90':i<4?'#993a13':'#0d7251')}
    {#if i===1||i===3}
     <line x1={points[i-1].x} y1={points[i-1].y} x2={p.x} y2={p.y} stroke={color} stroke-width={2*unit}/>
    {/if}
    <circle cx={p.x} cy={p.y} r={4*unit} fill={color} stroke="white" stroke-width={1.5*unit}/>
    <text x={p.x} y={p.y+(p.y-view.y>22*unit?-9:18)*unit} fill={color} font-size={13*unit}
     stroke="white" stroke-width={3*unit} paint-order="stroke" text-anchor="middle">{'ABCDO'[i]}</text>
   {/each}
   {#if cursor}<circle cx={cursor.x} cy={cursor.y} r={7*unit} fill="none" stroke="#345add" stroke-width={2*unit}/>{/if}
  </svg>
 </button>
 {#if reading.measured!==undefined&&reading.errorPct!==undefined}
  <p role="status">Check · {+reading.measured.toFixed(4)} m · {+reading.errorPct.toFixed(2)}% difference</p>
 {/if}
 {#if reading.problem||hint}<p role="alert">{reading.problem||hint}</p>{/if}
 <div class="pair">
  <button disabled={!points.length} onclick={()=>reset(points.length-1)}>Undo point</button>
  <button disabled={!points.length} onclick={()=>reset(0)}>Reset points</button>
 </div>
 {#if points.length===4&&!reading.problem}<button onclick={()=>mark(points[0])}>Use first point</button>{/if}
 {#if footprint}
  <p>Room · {roomWidth} × {roomDepth} m · right and down from O.</p>
  {#if footprint.x+footprint.w>width+.001||footprint.y+footprint.h>height+.001}
   <p role="alert">Part of the room lies outside this page.</p>
  {/if}
 {/if}
 <button class="apply" disabled={!placement} onclick={confirm}>Apply floor plan</button>
</section>
<style>
 section{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;color:#162125;font:14px/1.4 system-ui;min-width:0}
 .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
 .bar,.zoom{display:flex;align-items:center;justify-content:space-between;gap:4px;flex-wrap:wrap}
 .numeric{min-width:0;font:13px/1.45 system-ui}
 button,input{box-sizing:border-box;min-width:44px;min-height:44px;padding:6px;background:white;color:inherit;border:1px solid #b8c4c5;border-radius:8px;cursor:pointer;font:600 14px system-ui}
 input{display:block;width:100%;height:44px;margin-top:3px;cursor:text;font:16px system-ui}
 button:disabled{opacity:.5;cursor:default}
 .apply{background:#182123;color:white;border-color:#182123}
 .page{padding:0;overflow:hidden;border:0;background:#e9edee;display:block;cursor:crosshair;line-height:0}
 svg{display:block;width:100%;height:auto;max-height:340px;min-height:150px;touch-action:pan-y;user-select:none;-webkit-touch-callout:none}
 .magnified{touch-action:none}
 text{font-weight:700}
 p{font:13px/1.45 system-ui;margin:0;overflow-wrap:anywhere;color:#405356}
 [role=status],[role=alert]{background:#ecf4f2;color:#16483f;border-radius:6px;padding:7px}
 [role=alert]{background:#fff2df;color:#7c3308}
</style>
