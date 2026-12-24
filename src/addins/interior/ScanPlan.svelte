<script lang="ts">
 import type {Design} from './design'
 import type {DraftRoom,Palette} from './reconstruct'
 import {line,suggestion,selectHint} from './scan-openings'
 let {layout,doc,palette,merging,replacements,draft,revise}:{
  layout:DraftRoom;doc:Design;palette?:Palette;merging:boolean;replacements:string[];draft?:DraftRoom;revise:(d:DraftRoom)=>void
 }=$props()
 const r=$derived(layout.room)
</script>
<svg class="plan" role="img" aria-label="Proposed room plan" viewBox={'0 0 '+r.width+' '+r.depth}>
 <rect width={r.width} height={r.depth} fill={palette?.floorTone??'#eeeae3'} stroke="#363635" stroke-width=".05"/>
 {#if merging}
  {#each doc.parts as original}
   <rect x={original.x-original.width/2} y={original.z-original.depth/2} width={original.width} height={original.depth} transform={'rotate('+original.rotation+' '+original.x+' '+original.z+')'} fill="#8eacbd" stroke="#264557" stroke-width=".03"/>
  {/each}
 {:else}
  {#each layout.hints??[] as a,i}
   <path d={line(a,r)} stroke={layout.selectedHints?.includes(i)?'#066750':'#aa531c'} stroke-width=".09" stroke-dasharray={layout.selectedHints?.includes(i)?'none':'.08 .04'}/>
  {/each}
 {/if}
 {#each layout.parts as part,i}
  <g transform={'translate('+part.x+' '+part.z+')'}>
   <rect x={-part.width/2} y={-part.depth/2} width={part.width} height={part.depth} transform={'rotate('+part.rotation+')'} fill={merging&&replacements.includes(part.id)?'#226859':merging&&!draft?.parts.some(p=>p.id===part.id)?'#bb6442':'#222'} rx=".05"/>
   <text y=".06" text-anchor="middle" fill="white" font-size=".2">{i+1}</text>
  </g>
 {/each}
</svg>
{#if !merging&&layout.hints?.length}
 <p>Dashed lines mark possible openings. Confirm each against the actual wall. Only one back door and one left window are supported. Rotation clears opening choices.</p>
 {#each layout.hints as a,i}
  {const option=$derived(suggestion(a))}
  {const selected=$derived(layout.selectedHints?.includes(i)??false)}
  <div class="hint">
   <span>{a.face} · {option?.kind??'Recess'} ≈ {a.width} × {a.height} m · base {a.bottom} m</span>
   {#if option?.target===a.face}
    <button aria-pressed={selected} onclick={()=>revise(selectHint(layout,i))}>{selected?'Skip':'Include'} {option.kind.toLowerCase()}</button>
   {:else if option}<small>Rotate to {option.target.toLowerCase()} wall</small>
   {:else}<small>Check manually</small>{/if}
  </div>
 {/each}
 <small>Included openings are marked existing. Check the hinge side in Design. Scan files retain suggestions for fresh review.</small>
{/if}
<style>
 .plan{width:100%;height:23dvh;display:block;margin:12px 0}
 .hint{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 0;border-top:1px solid #ddd}
 p,small{line-height:1.5;color:#50565d}
 button{min-height:44px;border:1px solid #bbb;border-radius:8px;background:white;color:#222;padding:7px 10px;cursor:pointer}
 button[aria-pressed=true]{background:#066750;color:white}
</style>
