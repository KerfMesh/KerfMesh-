<script lang="ts">
 import type {Cutout} from './hood'
 let {title,base,top=base,height,left=0,cut,lines=[],plan,detail=''}:{
  title:string;base:number;top?:number;height:number;left?:number;cut?:Cutout;lines?:number[];
  plan?:{side:number;back:number;top:number;depth:number};detail?:string
 }=$props()
 const min=$derived(Math.min(0,left)),max=$derived(Math.max(base,left+top))
 const k=$derived(Math.min(316/(max-min),150/height)),x=$derived(194-(min+max)*k/2),y=$derived(131-height*k/2)
 const b=$derived(x+base*k),a=$derived(x+left*k),c=$derived(a+top*k),z=$derived(y+height*k)
 const ox=$derived(x+(plan?.side??0)*k),oy=$derived(y+(plan?.back??0)*k)
 const mm=(n:number)=>+n.toFixed(2)
</script>
<figure>
 <strong>{title}</strong>
 <svg viewBox="0 0 450 255" role="img" aria-label={title+' · '+mm(base)+' by '+mm(height)+' mm'}>
  <polygon points={[x,z,a,y,c,y,b,z].join(' ')} fill="#e3efed" stroke="#244f4f" stroke-width="1.8"/>
  {#if plan}
   <rect x={ox} y={oy} width={plan.top*k} height={plan.depth*k} fill="#cadeda" stroke="#244f4f" stroke-width="1.5"/>
   <path d={'M'+x+' '+y+'L'+ox+' '+oy+' M'+b+' '+y+'L'+(ox+plan.top*k)+' '+oy+' M'+x+' '+z+'L'+ox+' '+(oy+plan.depth*k)+' M'+b+' '+z+'L'+(ox+plan.top*k)+' '+(oy+plan.depth*k)} stroke="#668985"/>
  {/if}
  {#each lines as offset}
   <path d={'M'+(x+offset*k)+' '+y+'V'+z} stroke="#416e70" stroke-width="1.3" stroke-dasharray="6 3"/>
  {/each}
  {#if cut}
   <g fill="white" stroke="#224b4f" stroke-width="1.6">
    {#if cut.type==='Round'}
     <circle cx={ox+(cut.x+cut.w/2)*k} cy={oy+(cut.y+cut.d/2)*k} r={cut.w*k/2}/>
    {:else}
     <rect x={ox+cut.x*k} y={oy+cut.y*k} width={cut.w*k} height={cut.d*k}/>
    {/if}
   </g>
  {/if}
  <g fill="none" stroke="#839795" stroke-width="1">
   <path d={'M'+x+' '+(z+4)+'V224 M'+b+' '+(z+4)+'V224 M'+x+' 219H'+b}/>
   <path d={'M'+(c+4)+' '+y+'H399 M'+(b+4)+' '+z+'H399 M394 '+y+'V'+z}/>
   {#if top!==base||left!==0}<path d={'M'+a+' '+(y-4)+'V34 M'+c+' '+(y-4)+'V34 M'+a+' 39H'+c}/>{/if}
  </g>
  <g stroke="#253d41" stroke-width="1.5">
   <path d={'M'+(x-4)+' 223l8 -8 M'+(b-4)+' 223l8 -8 M390 '+(y+4)+'l8 -8 M390 '+(z+4)+'l8 -8'}/>
   {#if top!==base||left!==0}<path d={'M'+(a-4)+' 43l8 -8 M'+(c-4)+' 43l8 -8'}/>{/if}
  </g>
  <g font-family="system-ui,sans-serif" font-size="17" font-weight="500" fill="#19373b" text-anchor="middle">
   <text x={(x+b)/2} y="243">{mm(base)} mm</text>
   <text transform="translate(420 131) rotate(-90)">{mm(height)} mm</text>
   {#if top!==base||left!==0}<text x={(a+c)/2} y="27">{mm(top)} mm</text>{/if}
  </g>
 </svg>
 <figcaption>{detail}</figcaption>
</figure>
<style>
 figure{background:#f6f9f8;border:1px solid #dbe6e4;padding:14px;margin:0;border-radius:10px;min-width:0;color:#1e3233}
 strong{font:600 15px system-ui}svg{width:100%;display:block;margin:4px auto;max-width:590px}
 figcaption{font:13px/1.55 system-ui;color:#445b5e;font-variant-numeric:tabular-nums}
</style>
