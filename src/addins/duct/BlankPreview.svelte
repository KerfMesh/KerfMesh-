<script lang="ts">
 import type {Blank} from './fabrication'
 let {parts}:{parts:Blank[]}=$props()
 let current=$state(0)
 const index=$derived(Math.min(current,parts.length-1))
 const part=$derived(parts[index]),hole=$derived(part.hole)
 const mm=(x:number)=>+x.toFixed(3)
 const margin=$derived(Math.max(part.widthMm,part.heightMm)*.05)
</script>
<div>
 <button aria-label="Previous blank" disabled={!index} onclick={()=>current=index-1}>←</button>
 <select aria-label="Blank" value={index} onchange={e=>current=e.currentTarget.selectedIndex}>
  {#each parts as p,i}<option value={i}>{i+1} · {p.id} · {p.label}</option>{/each}
 </select>
 <button aria-label="Next blank" disabled={index===parts.length-1} onclick={()=>current=index+1}>→</button>
</div>
<strong>{mm(part.widthMm)} × {mm(part.heightMm)} mm</strong>
<small>{part.material} · {part.gauge} mm · {(part.areaMm2/1e6).toFixed(3)} m²</small>
<svg role="img" aria-label={'Flat drawing · '+part.id}
 viewBox={[-margin,-margin,part.widthMm+2*margin,part.heightMm+2*margin].join(' ')}>
 <polygon points={part.outline.join(' ')} fill="#deeeee"/>
 {#if hole?.type==='Round'}
  <circle cx={hole.x+hole.w/2} cy={hole.y+hole.d/2} r={hole.w/2} fill="white"/>
 {:else if hole}
  <rect x={hole.x} y={hole.y} width={hole.w} height={hole.d} fill="white"/>
 {/if}
 {#each part.folds as f}
  <line x1={f.a[0]} y1={f.a[1]} x2={f.b[0]} y2={f.b[1]}><title>{f.label}</title></line>
 {/each}
 {#if part.seam}
  <line x1={part.widthMm-part.seam} y1="0" x2={part.widthMm-part.seam} y2={part.heightMm} class="seam"/>
 {/if}
</svg>
<small>Solid cut · Dashed fold · Dotted seam · mm from top left</small>
{#each part.details??[] as row}<span>{row}</span>{/each}
{#each part.folds as f}<span>Fold {f.label}</span>{/each}
{#if part.seam}<span>Closing seam · {part.seam} mm on right edge</span>{/if}
{#if hole}<span>{hole.type} cut · {hole.w} × {hole.d} mm · X {hole.x}, Y {hole.y} to top left</span>{/if}
<style>
 div{display:flex;gap:6px}select,button{font:16px system-ui;border:1px solid #bdc9ca;background:white;color:#172426;cursor:pointer;border-radius:8px;padding:6px}
 select{min-width:0;flex:1}button{min-width:44px;min-height:44px}button:disabled{opacity:.5}
 strong,small{text-align:center;letter-spacing:normal}small{font:13px system-ui;color:#465659}strong{font-size:18px}
 svg{width:100%;height:clamp(150px,26svh,330px);background:#f6f9f9;border-radius:8px}
 svg>*{stroke:#006675;stroke-width:1.7;vector-effect:non-scaling-stroke}
 line{stroke:#9b440f;stroke-dasharray:7 4}line.seam{stroke:#392b60;stroke-dasharray:2 3}
</style>
