<script lang="ts">
 import type {Site} from './site-plan'
 import type {Changes} from '../../sdk/studio'
 import {columnAt,grabColumn} from './column'
 let {s,placing,apply,select}:{s:Site;placing:boolean;apply:(changes:Changes)=>void;select:()=>void}=$props()
 let svg:SVGSVGElement,drag:{id:number;dx:number;dz:number}|undefined
 let preview=$state.raw<ReturnType<typeof columnAt>>(),warning=$state('')
 function local(e:PointerEvent){
  const transform=svg.getScreenCTM()!
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse())
  return {x:p.x/u,z:p.y/u,pad:23/(transform.a*u)}
 }
 function begin(e:PointerEvent){
  if(!e.isPrimary||e.button!==0||drag)return
  const {x,z,pad}=local(e)
  const grab=grabColumn(v,x,z,pad)
  if(!grab&&!placing)return
  warning=''
  svg.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,...(grab??{dx:0,dz:0})}
  move(e)
 }
 function move(e:PointerEvent){
  if(drag?.id!==e.pointerId)return
  const {x,z}=local(e)
  try{preview=columnAt(v,x-drag.dx,z-drag.dz)}
  catch(err){warning=(err as Error).message;preview=undefined}
 }
 function cancel(e:PointerEvent){
  if(drag?.id!==e.pointerId)return
  drag=undefined;preview=undefined
 }
 function finish(e:PointerEvent){
  if(drag?.id!==e.pointerId)return
  move(e)
  const drop=preview
  cancel(e)
  if(drop){select();apply(drop)}
 }
 const v=$derived(s.v),u=$derived(Math.min(680/v.width,380/v.depth))
 const w=$derived(v.width*u),d=$derived(v.depth*u)
 const size=$derived(s.p.width*u/1000)
</script>
{#if placing}
 <div class="hint">{#if preview}Left {preview.columnX.toFixed(3)} m · Back {preview.columnZ.toFixed(3)} m
 {:else}Tap the plan to place the column or drag it to move.{/if}</div>
{/if}
{#if warning}<div role="alert">{warning}</div>{/if}
<svg bind:this={svg} class={{placing}} onpointerdown={begin} onpointermove={move} onpointerup={finish}
 onpointercancel={cancel} onlostpointercapture={cancel} viewBox={'-38 -38 '+(w+76)+' '+(d+76)} role="img" aria-label="Dimensioned site drawing with duct, supports and equipment">
 <rect width={w} height={d} fill="#f5f6f6" stroke="#283134" stroke-width="2"/>
 <text x={w/2} y="-15">Back wall · {v.width} m</text>
 <text transform={'translate(-15 '+d/2+') rotate(-90)'}>{v.depth} m</text>
 <text x={w/2} y={d+24}>Front</text>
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
 <polyline points={s.points.map(([x,,z])=>[x*u,z*u].join(',')).join(' ')} fill="none" stroke={s.issues.length?'#b43b15':'#24595b'}
  stroke-linejoin="round" stroke-width={Math.max(3,size)}/>
 {#each s.parts as l}
  {const horizontal=$derived(l.a[0]!==l.b[0])}
  {#each l.supports as r}
   <path transform={'translate('+r.x*u+' '+r.z*u+') rotate('+(horizontal?0:90)+')'} d={'M0 '+(-size/2-4)+'v'+(size+8)} stroke="#15191a" stroke-width="3"/>
  {/each}
  <text x={(l.a[0]+l.b[0])*u/2+(horizontal?0:20)} y={(l.a[2]+l.b[2])*u/2+(horizontal?-size/2-7:4)}>{l.id}{l.a[1]===l.b[1]?'':l.b[1]>l.a[1]?' ↑':' ↓'}</text>
 {/each}
 <circle cx={v.startX*u} cy={s.points[0][2]*u} r="6" fill="white" stroke="#212529" stroke-width="2"/>
 <circle cx={s.end[0]*u} cy={s.end[2]*u} r="6" fill="#2ac49a" stroke="#172421" stroke-width="2"/>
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
<style>
 .hint{font:550 13px/1.3 system-ui;color:#175651}
 .placing,.handle{touch-action:none;cursor:crosshair}
 .handle{cursor:grab}
 svg{width:100%;height:auto;max-height:38svh;display:block;user-select:none;-webkit-touch-callout:none}
 text{font:600 17px system-ui;text-anchor:middle;fill:#19252a;paint-order:stroke;stroke:white;stroke-width:3px}
</style>
