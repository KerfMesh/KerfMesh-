<script lang="ts">
 import {sectionAt,type Building,type PlacedRoom} from '../../sdk/building'
 import type {Changes} from '../../sdk/studio'
 import {roomAt,type Home} from './model'
 let {doc,model,current,section,select,edit}:{doc:Home;model:Building;current:PlacedRoom;section:boolean;select:(id:string)=>void;edit:(c:Changes)=>void}=$props()
 const rooms=$derived(model.rooms.filter(p=>section||p.level===current.level))
 const x0=$derived(Math.min(...rooms.map(p=>p.bounds.x))),x1=$derived(Math.max(...rooms.map(p=>p.bounds.x+p.bounds.w)))
 const z0=$derived(section?0:Math.min(...rooms.map(p=>p.bounds.z)))
 const z1=$derived(section?model.height:Math.max(...rooms.map(p=>p.bounds.z+p.bounds.d)))
 const size=$derived(Math.max((x1-x0)/38,(z1-z0)/28,.18))
 const pad=$derived(2.8*size)
 const box=$derived([x0-pad,z0-pad,x1-x0+2*pad,z1-z0+2*pad].join(' '))
 const cut=$derived(sectionAt(model,doc.rates.cut))
 let canvas:SVGSVGElement,drag=$state<{id:string;pointer:number;x:number;z:number;dx:number;dz:number}>()
 function local(e:PointerEvent){
  return new DOMPoint(e.clientX,e.clientY).matrixTransform(canvas.getScreenCTM()!.inverse())
 }
 function start(e:PointerEvent,p:PlacedRoom){
  if(e.button!==0||drag)return
  select(p.id)
  const q=local(e)
  canvas.setPointerCapture(e.pointerId)
  drag={id:p.id,pointer:e.pointerId,x:q.x,z:q.y,dx:0,dz:0}
 }
 function move(e:PointerEvent){
  if(!drag||drag.pointer!==e.pointerId)return
  const q=local(e)
  drag.dx=Math.round((q.x-drag.x)*20)/20;drag.dz=Math.round((q.y-drag.z)*20)/20
 }
 function end(e:PointerEvent){
  if(!drag||e.pointerId!==drag.pointer)return
  move(e)
  const {id,dx,dz}=drag
  drag=undefined
  if(!dx&&!dz)return
  const p=roomAt(doc,id)
  edit({[id+'.x']:+(p.x+dx).toFixed(6),[id+'.z']:+(p.z+dz).toFixed(6)})
 }
 function key(e:KeyboardEvent,id:string){
  if(e.key==='Enter'||e.key===' '){e.preventDefault();select(id)}
 }
 function colour(id:string){return id===current.id?'#d4e1df':'#fff'}
</script>
<div class="board">
 <svg role="group" aria-label={section?'Building section':'Floor plan, drag a room or select it with Enter'} viewBox={box} bind:this={canvas}
  onpointermove={move} onpointerup={end} onpointercancel={()=>drag=undefined} onlostpointercapture={()=>drag=undefined}>
  {#if section}
   {#each model.levels as l}
    <line x1={x0} x2={x1} y1={z1-l.base} y2={z1-l.base} stroke="#92989b" stroke-dasharray=".08 .08"/>
    <text x={x0-size} y={z1-l.base} font-size={size}>L{l.level}</text>
   {/each}
   {#each cut as c}
    <rect x={c.x} y={z1-c.base-c.height} width={c.width} height={c.height} fill={colour(c.id)} stroke="#15191b" stroke-width=".05"/>
    {#if c.width>size*5}
     <text x={c.x+c.width/2} y={z1-c.base-c.height/2} font-size={size}>{c.height} m</text>
    {/if}
   {/each}
  {:else}
   {#each rooms as p (p.id)}
    {const tile=$derived(p.slabs.reduce((a,b)=>a.w*a.d>b.w*b.d?a:b))}
    {const cx=$derived(tile.x+tile.w/2)}
    {const cz=$derived(tile.z+tile.d/2)}
    {const name=$derived(roomAt(doc,p.id).name)}
    <g role="button" aria-label={'Select '+name} aria-pressed={current.id===p.id} tabindex="0"
     transform={drag?.id===p.id?'translate('+drag.dx+' '+drag.dz+')':''}
     onkeydown={e=>key(e,p.id)} onpointerdown={e=>start(e,p)} onclick={()=>select(p.id)}>
     {#each p.slabs as s}<rect x={s.x} y={s.z} width={s.w} height={s.d} fill={colour(p.id)}/>{/each}
     {#each p.items as part}
      <rect x={part.x} y={part.z} width={part.w} height={part.d} stroke="#98a7ab" stroke-width=".03" fill="#bcc7c955"/>
     {/each}
     {#each p.walls as w}
      <line x1={w.a[0]} y1={w.a[1]} x2={w.b[0]} y2={w.b[1]} stroke="#212629" stroke-width=".065" stroke-linecap="square"/>
     {/each}
     {#each p.portals as o}
      <line x1={o.a[0]} y1={o.a[1]} x2={o.b[0]} y2={o.b[1]} stroke={o.kind==='Door'?'#b36b2d':'#4488ae'} stroke-width=".11"/>
     {/each}
     {#if tile.d>size*2.7}
      <text x={cx} y={cz-size*.25} font-weight="600" font-size={Math.min(size*1.1,tile.w*1.45/name.length)}>{name}</text>
      <text x={cx} y={cz+size*1.15} font-size={Math.min(size,tile.w/6)}>{+p.floor.toFixed(2)} m²</text>
     {/if}
    </g>
   {/each}
   {#if doc.rates.cut>=z0&&doc.rates.cut<=z1}
    <line x1={x0-size} x2={x1+size} y1={doc.rates.cut} y2={doc.rates.cut} stroke="#78553b" stroke-dasharray=".16 .1" stroke-width=".025" pointer-events="none"/>
   {/if}
  {/if}
  <text x={(x0+x1)/2} y={z1+size*1.9} font-size={size}>{+(x1-x0).toFixed(3)} m</text>
  <text transform={'translate('+(x1+size*1.7)+' '+(z0+z1)/2+') rotate(-90)'} font-size={size}>{+(z1-z0).toFixed(3)} m</text>
 </svg>
 {#if section&&!cut.length}<p>No rooms at this section. Adjust Section at Z.</p>{/if}
</div>
<style>
 .board{background-color:#f9fafb;background-image:radial-gradient(#d9dddf 1px,transparent 1px);background-size:18px 18px;position:relative}
 svg{width:100%;height:clamp(330px,54dvh,760px);display:block;font-family:system-ui;user-select:none}
 text{text-anchor:middle;fill:#262a2b;pointer-events:none}
 g{cursor:grab;touch-action:none}g:active{cursor:grabbing}g:focus-visible{outline:2px dashed #407681}
 p{position:absolute;inset:40% 0 auto;text-align:center}
 @media(max-width:720px){svg{height:340px}}
</style>
