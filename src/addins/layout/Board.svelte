<script lang="ts">
 import {onMount,untrack} from 'svelte'
 import type {DocumentView} from '../../sdk/documents'
 import {projectPoint,type Sheet,type Edit,type Occurrence} from '../../sdk/sheet'
 let {view,ghost,move,selected,iso=false}:{selected:string;view:DocumentView<Sheet,Edit>;ghost?:Occurrence;move:(x:number,y:number)=>void;iso?:boolean}=$props()
 let sheet=$state.raw(untrack(()=>view.snapshot().value))
 onMount(()=>view.subscribe(()=>sheet=view.snapshot().value))
 let surface:SVGSVGElement
 export function locate(clientX:number,clientY:number){
  const bounds=surface.getBoundingClientRect()
  if(clientX<bounds.left||clientX>bounds.right||clientY<bounds.top||clientY>bounds.bottom)return
  const matrix=surface.getScreenCTM()
  if(!matrix)return
  const p=new DOMPoint(clientX,clientY).matrixTransform(matrix.inverse())
  const x=iso?p.x/Math.sqrt(3)-p.y:p.x,y=iso?-p.x/Math.sqrt(3)-p.y:-p.y
  return {x,y}
 }
 function pointer(e:PointerEvent){
  if(!ghost||!e.isPrimary||e.button!==0)return
  const position=locate(e.clientX,e.clientY)
  if(position)move(position.x,position.y)
 }
 const projection=$derived(iso?'axonometric':'plan')
 const items=$derived(ghost?[...sheet.items,ghost]:sheet.items)
</script>
<section>
 <b>{iso?'Axonometric':'Plan'}</b>
 <svg bind:this={surface} role="img" aria-label={projection+' placement surface'} viewBox={iso?'-4.7 -3 9.4 6':'-3.4 -2.4 6.8 4.8'} onpointerdown={pointer}>
  <g transform={iso?'matrix(.8660254 -.5 .8660254 .5 0 0)':''}>
   <rect x="-3" y="-2" width="6" height="4" fill="#f6f7f6"/>
   {#each Array(11) as _,i}<path d={'M'+(i*.5-2.5)+' -2v4'} class="grid"/>{/each}
   {#each Array(7) as _,i}<path d={'M-3 '+(i*.5-1.5)+'h6'} class="grid"/>{/each}
   {#each items as p}
    <g transform={'translate('+p.x+' '+(-p.y)+') rotate('+p.angle+') scale('+p.size+')'} class={{ghost:p===ghost,selected:p.id===selected}}>
     {#if p.definition.id==='door'}
      <path d="M-.5 .5v-1a1 1 0 0 1 1 1Z"/>
     {:else if p.definition.id==='bolt'}
      <path d="M.5 0L.25 .433H-.25L-.5 0L-.25 -.433H.25Z"/>
     {:else}
      <circle r=".5"/><path d="M-.5 0h1M0 -.5v1"/>
     {/if}
    </g>
   {/each}
  </g>
  {#each items as p,i}
   {const q=$derived(projectPoint({version:1,x:0,y:0,scale:1,projection},p))}
   <text x={q.x} y={q.y-.09} font-size=".15" text-anchor="middle">{i+1}</text>
  {/each}
 </svg>
</section>
<style>
 section{position:relative;flex:1;min-width:0;min-height:0;border-radius:12px;background:white;border:1px solid #dedfdd}
 b{position:absolute;top:12px;left:14px}
 svg{height:100%;width:100%;touch-action:none}
 path,rect,circle{vector-effect:non-scaling-stroke;stroke:#333;stroke-width:1.5}
 g g{fill:#bdc8c9}.grid{stroke:#ddd;stroke-width:1}.selected{fill:#81c3da}.ghost{fill:#f1c76c}.ghost path,.ghost circle{stroke-dasharray:4 2}
</style>
