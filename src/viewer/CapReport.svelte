<script lang="ts">
 import type {CapReport,DisplayMode,SectionFill} from '../sdk'
 let {fill=$bindable(),caps,display,parts,updateCut}:{
  fill:SectionFill;caps?:CapReport;display:DisplayMode;parts:readonly {name:string;id:string}[];updateCut:()=>void
 }=$props()
</script>
            <div class="toolrow caprow">
              <label>Fill
                <select aria-label="Section fill" value={fill} onchange={e=>{
                  fill=e.currentTarget.value as SectionFill
                  updateCut()
                }}>
                  <option value="open">Open</option>
                  <option value="solid">Solid</option>
                  <option value="hatch">Hatch</option>
                  <option value="cross">Cross-hatch</option>
                </select>
              </label>
              <small role="status" title={caps?.issues?.length?caps.issues.map(p=>p.id+' · '+p.reason).join('\n'):'Only closed, opaque parts receive caps. Picks pass through the fill.'}>
                {#if fill==='open'}No fill
                {:else if display==='wireframe'}Wireframe hides fill
                {:else if caps?.failed}Fill incomplete
                {:else if !caps || caps.busy}Preparing fill…
                {:else}
                  {caps.filled} capped{caps.open ? ' · '+caps.open+' open' : ''}{caps.skipped ? ' · '+caps.skipped+' skipped' : ''}
                {/if}
              </small>
            </div>

{#if caps?.issues?.length&&fill!=='open'}
 <details>
  <summary>Section issues · {caps.issues.length} shown</summary>
  {#each caps.issues as item}
   <p>{parts.find(x=>x.id===item.id)?.name??'Part'} · {item.id} · {item.reason}</p>
  {/each}
  <p>First 20 affected occurrences. Section fills are mesh estimates.</p>
 </details>
{/if}
<style>
 details{background:var(--canvas);padding:8px;max-height:160px;overflow:auto;overflow-wrap:anywhere}
 summary{cursor:pointer;min-height:32px}
</style>
