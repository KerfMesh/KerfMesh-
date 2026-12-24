<script lang="ts">
 import type {Design} from './design'
 import {compareSchemes,schemesCsv} from './schemes'
 import {swatch} from './finish-colors'
 import {money,download} from './format'
 let {doc,choose,draft}:{doc:Design;choose:(id:string,value:string)=>void;draft:boolean}=$props()
 const report=$derived(compareSchemes(doc))
 function preview(changes:Record<string,string>){
  for(const [id,value] of Object.entries(changes))choose(id,value)
 }
</script>
{#if report.eligible}
 <p>{report.eligible} proposed · {report.kept} kept as is. Existing pieces and sets linked to them keep their finishes.</p>
 {#if doc.room.useColours&&(doc.room.wallTone||doc.room.floorTone)}
  <div class="tones">
   {#if doc.room.wallTone}<i style:background={doc.room.wallTone}></i> Wall {doc.room.wallTone}{/if}
   {#if doc.room.floorTone}<i style:background={doc.room.floorTone}></i> Floor {doc.room.floorTone}{/if}
  </div>
  <small>Scan colours uses the nearest base colour to the wall for sofas and planters, and the floor for other furniture. One tone covers both if needed. Lighting affects the result.</small>
 {/if}
 {#each report.options as option}
  <article>
   <b>{option.name}</b>
   <div class="tones">{#each [...new Set(option.rows.map(row=>row.next))] as finish}
    <span><i style:background={swatch(finish)}></i> {finish}</span>
   {/each}</div>
   <div class="price"><b>{money(option.total)}</b>
    {#if option.delta!==null}<span>{option.delta===0?'Same cost':(option.delta<0?'Save ':'Add ')+money(Math.abs(option.delta))}</span>{/if}
   </div>
   {#if option.variance!==null}
    <small>{money(Math.abs(option.variance))} {option.variance<0?'over budget':'remaining'}</small>
   {:else}<small>Missing prices for {option.missing.join(', ')}</small>{/if}
   {#if option.count}
    <details>
     <summary>{option.count} finish {option.count===1?'change':'changes'}</summary>
     {#each option.rows.filter(row=>row.next!==row.from) as row}
      <div>{row.label} · {row.from} → {row.next}</div>
     {/each}
    </details>
    <button class="wide" disabled={draft||option.total===null} onclick={()=>preview(option.changes)}>Preview {option.name}</button>
   {:else}<small>Current finishes</small>{/if}
  </article>
 {/each}
 <button class="wide" disabled={draft} onclick={()=>download('Room-finishes.csv',schemesCsv(report))}>Export finish comparison</button>
 <small>Totals include the whole room. Preview a scheme, then apply or cancel all its changes together.</small>
{:else}
 <p>Add proposed furniture to compare finishes. Existing pieces and sets linked to them stay unchanged.</p>
{/if}
<style>
 article{border-top:1px solid #ccc;padding:13px 0 5px}
 .tones,.price{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0}
 .price{justify-content:space-between}
 i{display:inline-block;width:16px;height:16px;border:1px solid #0002;border-radius:50%;vertical-align:middle}
 span{white-space:nowrap}
 small{display:block;line-height:1.45;margin-bottom:6px}
 summary{cursor:pointer;padding:7px 0}
 button.wide{margin:7px 0;white-space:normal;min-height:40px}
</style>
