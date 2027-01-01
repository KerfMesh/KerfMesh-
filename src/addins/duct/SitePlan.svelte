<script lang="ts">
 import type {PlanLayer} from './plan-calibration'
 import {planGesture} from './plan-gesture'
 import {projected} from './span-projection'
 import type {Site} from './site-plan'
 import type {Changes} from '../../sdk/studio'
 import {aimWall,angle,type Preview} from './elbow'
 import {hitGuide,planLayout,type Routes} from './guides'
 import RouteGuides from './RouteGuides.svelte'
 import {extent} from './blower'
 import {vertical} from './site-fields'
 import {columnAt,grabColumn} from './column'
 let {floor,s,placing,apply,select,turn,proposal,guides,add}:{floor?:PlanLayer;s:Site;add:(way:string)=>void;guides?:Routes;turn?:(way:string)=>void;proposal?:Preview;placing:boolean;apply:(changes:Changes)=>void;select:()=>void}=$props()
 let width=$state(0),height=$state(0)
 function guideAt(e:PointerEvent){
  const r=svg.getBoundingClientRect()
  return hitGuide(view,e.clientX-r.left,e.clientY-r.top)
 }
 let svg:SVGSVGElement
 let preview=$state.raw<ReturnType<typeof columnAt>>(),warning=$state('')
 function local(e:PointerEvent){
  const transform=svg.getScreenCTM()!
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse())
  return {x:p.x/u,z:p.y/u,pad:23/(transform.a*u)}
 }
 function begin(start:PointerEvent){
  const {x,z,pad}=local(start)
  const grab=grabColumn(v,x,z,pad)
  const way=guideAt(start),source=guides,site=s,mode=placing
  if(!placing&&(!grab||way)){
   if(!turn)return
   return {finish(e:PointerEvent,tap:boolean){
    if(!tap||source!==guides||site!==s||mode!==placing)return
    const hit=guideAt(e)
    if(hit||way){
     if(hit&&hit===way)add(hit)
     return
    }
    const {x,z,pad}=local(e)
    const dx=x-s.end[0],dz=z-s.end[2]
    if(Math.hypot(dx,dz)>pad*.45)turn?.(aimWall(dx,dz))
   }}
  }
  const {dx,dz}=grab??{dx:0,dz:0}
  function move(e:PointerEvent){
   const {x,z}=local(e)
   try{preview=columnAt(v,x-dx,z-dz);warning=''}
   catch(err){warning=(err as Error).message;preview=undefined}
  }
  function cancel(){preview=undefined;warning=''}
  move(start)
  return {move,cancel,finish(e:PointerEvent){
   if(site!==s||mode!==placing)return cancel()
   move(e)
   const drop=preview
   preview=undefined
   if(drop){select();apply(drop)}
  }}
 }
 const v=$derived(s.v),u=$derived(Math.min(680/v.width,380/v.depth))
 const w=$derived(v.width*u),d=$derived(v.depth*u)
 const bounds=$derived(extent(v,s.fan))
 const ox=$derived(bounds.low[0]*u),oz=$derived(bounds.low[2]*u)
 const vw=$derived(bounds.high[0]*u-ox),vh=$derived(bounds.high[2]*u-oz)
 const view=$derived(planLayout(guides,u,vw,vh,width,height,ox,oz))
 const target=$derived(proposal?.site?.end)
 const tint=$derived(proposal?.problem?'#b23a19':'#008575')
 const size=$derived(s.p.width*u/1000)
 const colour=$derived(s.issues.length?'#b43b15':'#24595b')
 const varied=$derived(s.parts.some(l=>l.taperM))
 const spans=$derived(s.branches.length?[...s.parts,...s.branches]:s.parts)
</script>
{#if placing}
 <div class="hint">{#if preview}Left {preview.columnX.toFixed(3)} m · Back {preview.columnZ.toFixed(3)} m
 {:else}Tap to place. Drag to move. Lift to confirm.{/if}</div>
{/if}
{#if warning}<div role="alert">{warning}</div>{/if}
<div class="drawing">
<svg bind:this={svg} bind:clientWidth={width} bind:clientHeight={height} class={{placing,choosing:!!guides}} {@attach (node:SVGSVGElement)=>planGesture(node,begin)} viewBox={[ox-38,oz-38,vw+76,vh+76].join(' ')} role="img" aria-label="Dimensioned site drawing with duct, supports and equipment">
 <rect width={w} height={d} fill="#f5f6f6" stroke="#283134" stroke-width="2"/>
 {#if floor}
  <svg x="0" y="0" width={w} height={d} overflow="hidden" pointer-events="none">
   <image href={floor.url} x={floor.x*u} y={floor.y*u} width={floor.width*u} height={floor.height*u}
    preserveAspectRatio="none" opacity=".62" aria-label="PDF floor plan"/>
  </svg>
 {/if}
 <text x={w/2} y="-15">Back wall · {v.width} m</text>
 <text transform={'translate(-15 '+d/2+') rotate(-90)'}>Left · {v.depth} m</text>
 <text transform={'translate('+(w+23)+' '+d/2+') rotate(90)'}>Right wall</text>
 <text x={w/2} y={d+24}>Front wall</text>
 {#each s.objects as o}
  {#if o.id!=='Column'}<rect x={o.min[0]*u} y={o.min[2]*u} width={(o.max[0]-o.min[0])*u} height={(o.max[2]-o.min[2])*u} fill="#bab7b2" stroke="#635f59"/>{/if}
 {/each}
 {#if s.equipment}
  {#each [s.equipment.shell,s.equipment.bench] as b}
   {#if b}
    <rect x={b.min[0]*u} y={b.min[2]*u} width={(b.max[0]-b.min[0])*u} height={(b.max[2]-b.min[2])*u}
     stroke="#27373c" fill={b===s.equipment.shell?'#e5eceb':'#a8c1bd'} stroke-dasharray={b===s.equipment.shell?'':'5 3'}/>
   {/if}
  {/each}
 {/if}
 {#each s.branchHoods as e}
  <g transform={'translate('+e.origin[0]*u+' '+e.origin[2]*u+') rotate('+e.yaw*180/Math.PI+')'}>
   <title>{e.id} hood · {e.hood.l} × {e.hood.d} mm</title>
   <rect width={e.hood.l*u/1000} height={e.hood.d*u/1000} stroke="#27373c" fill="#e5eceb"/>
   <rect x={e.hood.side*u/1000} y={e.hood.back*u/1000} width={e.hood.top*u/1000} height={e.hood.depth*u/1000} stroke="#819392" fill="none"/>
  </g>
 {/each}
 {#if !varied}
  <polyline points={s.points.map(([x,,z])=>[x*u,z*u].join(',')).join(' ')} fill="none" stroke={colour}
   stroke-linejoin="round" stroke-width={Math.max(3,size)}/>
 {/if}
 {#each spans as l}
  {const horizontal=$derived(l.a[0]!==l.b[0])}
  {const section=$derived(varied||'kind' in l?projected(l,[l.a[0]*u,l.a[2]*u],[l.b[0]*u,l.b[2]*u],u,'width'):undefined)}
  {const half=$derived(section?.half??size/2)}
  {#if section}
   <g transform={section.transform}>
    <title>{l.id} · {l.p.label} · {+l.lengthM.toFixed(3)} m</title>
    <polygon points={section.points} fill={colour}/>
    {#if 'kind' in l}
     <circle r="5" fill="white" stroke={colour} stroke-width="2"/>
     {const e=$derived(s.branchHoods.find(h=>h.id===l.id))}
     {#if e}
      <g transform={'translate('+l.lengthM*u+' 0)'} fill={colour} stroke="white" stroke-width="2">
       <title>{e.id} drop · {e.drop} m</title>
       {#if e.p.round}<circle r={half}/>
       {:else}<rect x={-e.p.height*u/2000} y={-half} width={e.p.height*u/1000} height={2*half}/>{/if}
      </g>
     {:else}
      <circle cx={l.lengthM*u} r="6" fill={colour} stroke="white" stroke-width="2"/>
     {/if}
    {:else if l!==s.parts[0]}
     <circle r={Math.max(1.5,l.fromP.width*u/2000)} fill={colour}/>
    {/if}
   </g>
  {/if}
  {#each l.supports as r}
   <path transform={'translate('+r.x*u+' '+r.z*u+') rotate('+(section?.rotation??(horizontal?0:90))+')'} d={'M0 '+(-half-4)+'v'+(2*half+8)} stroke="#15191a" stroke-width="3"/>
  {/each}
  <text x={(l.a[0]+l.b[0])*u/2+(horizontal?0:section?half+15:20)} y={(l.a[2]+l.b[2])*u/2+(horizontal?-half-7:4)}>{l.id}{'kind' in l?' '+l.kind:l.a[1]===l.b[1]?'':l.b[1]>l.a[1]?' ↑':' ↓'}</text>
 {/each}
 {#if s.fan}
  {const f=$derived(s.fan)}
  <polyline points={f.points.map(([x,,z])=>[x*u,z*u].join(',')).join(' ')} stroke="#00806d" fill="none" stroke-width={Math.max(size,4)} stroke-dasharray="12 4"/>
  <circle cx={f.exit[0]*u} cy={f.exit[2]*u} r={Math.max(size/2,8)} fill="none" stroke="#b85815" stroke-width="4"/>
  <g transform={'translate('+f.center[0]*u+' '+f.center[2]*u+')'}>
   <title>Blower · inlet {f.port[1]} m above floor</title>
   <circle r={Math.max(15,f.half*u)} fill="#153d43" stroke="white" stroke-width="2"/>
   <path d="M0 0V-10M0 0L9 6M0 0L-9 6" stroke="white" stroke-width="5" stroke-linecap="round"/>
  </g>
 {/if}
 <circle cx={v.startX*u} cy={s.points[0][2]*u} r="6" fill="white" stroke="#212529" stroke-width="2"/>
 <circle cx={s.end[0]*u} cy={s.end[2]*u} r="6" fill="#2ac49a" stroke="#172421" stroke-width="2"/>
 {#if turn&&!vertical(s.prior)}
  <g transform={'translate('+s.end[0]*u+' '+s.end[2]*u+') rotate('+angle(s.prior)+')'}>
   <path d="M-21 -10 L2 0 L-21 10 L-16 0Z" stroke="white" stroke-width="2.5" fill="#132f32"/>
  </g>
 {/if}
 {#if target}
  {const tx=$derived(Math.max(0,Math.min(w,target[0]*u)))}
  {const tz=$derived(Math.max(0,Math.min(d,target[2]*u)))}
  {#if vertical(v.nextWay)}
   <circle cx={tx} cy={tz} r="18" fill={tint} stroke="white" stroke-width="2"/>
   <path transform={'translate('+tx+' '+tz+') rotate('+(v.nextWay==='Up'?0:180)+')'} d="M0 11V-10M-8 -2L0 -10L8 -2" stroke="white" fill="none" stroke-width="4"/>
  {:else if !view}
   <line x1={s.end[0]*u} y1={s.end[2]*u} x2={tx} y2={tz} stroke={tint} stroke-width={Math.max(8,s.tip.width*u/1000)} opacity=".21"/>
   <line x1={s.end[0]*u} y1={s.end[2]*u} x2={tx} y2={tz} stroke={tint} stroke-width="6" stroke-dasharray="10 6"/>
   <path transform={'translate('+tx+' '+tz+') rotate('+angle(v.nextWay)+')'} d="M-19 -13 L5 0 L-19 13 L-14 0Z" stroke="white" stroke-width="2" fill={tint}/>
  {/if}
 {/if}
 {#if preview||v.column==='On'}
  {const c=$derived(preview??v)}
  <g transform={'translate('+c.columnX*u+' '+c.columnZ*u+')'} class="handle">
   <rect x={-v.columnW*u/2} y={-v.columnD*u/2} width={v.columnW*u} height={v.columnD*u}
    fill={preview?'#a6e2ce':'#d7d3ca'} fill-opacity=".86" stroke="#242d2c" stroke-width="3"/>
   <path d="M-12 0H12M0 -12V12" stroke="#183d39" stroke-width="3"/>
   <circle r={Math.max(30,w*.08)} fill="transparent"/>
  </g>
 {/if}
</svg>
{#if view}<RouteGuides {view}/>{/if}
</div>
<style>
 .drawing{position:relative;min-width:0}
 .choosing{cursor:pointer}
 .hint{font:550 13px/1.3 system-ui;color:#175651}
 .placing,.handle{touch-action:none;cursor:crosshair}
 .handle{cursor:grab}
 .drawing>svg{width:100%;height:auto;max-height:38svh;display:block;user-select:none;-webkit-touch-callout:none}
 text{font:600 19px system-ui;text-anchor:middle;fill:#19252a;paint-order:stroke;stroke:white;stroke-width:3px}
</style>
