<script lang="ts">
 import type {Site} from './site-plan'
 import type {AirAnalysis} from './air-network'
 import {displayFlow} from './air-fields'
 import {balanceAir} from './air-balance'
 import {balanceCSV,beforeBalance} from './balance-review'
 import VelocityMap from './VelocityMap.svelte'
 let {site,analysis,unit,velocity,download,dirty}:{
  site:Site;analysis:AirAnalysis;unit:string;velocity:boolean;dirty:boolean
  download:(name:string,report:()=>string)=>void
 }=$props()
 const result=$derived(balanceAir(site,analysis))
 const canCompare=$derived(!result.issue&&result.rows.length>1)
 const max=$derived(Math.max(1,...result.rows.map(r=>Math.max(r.flow,r.unbalancedFlow??0))))
 const flow=(n:number)=>+displayFlow(n,unit).toFixed(2)
 const decimals=(x:number)=>x>0&&x<.005?'<0.01':x.toFixed(2)
 let open=$state(false)
 const showOpen=$derived(open&&canCompare)
 const predicted=$derived(showOpen&&velocity?beforeBalance(site,result):undefined)
</script>
{#if velocity}
 {#if canCompare}
  <div class="switch" role="group" aria-label="Velocity flows">
   <button aria-pressed={!showOpen} onclick={()=>open=false}>Design</button>
   <button aria-pressed={showOpen} onclick={()=>open=true}>Before balance</button>
  </div>
 {/if}
 <VelocityMap site={predicted?.site??site} analysis={predicted?.analysis??analysis} {unit}/>
 {#if predicted}<p>Predicted at the same total flow, with no balancing resistance.</p>{/if}
{:else}
 {#if result.issue}<p role="status">{result.issue}</p>{/if}
 {#if result.rows.length}
  <div class="summary" role="status">
   <b>Balanced pressure · {decimals(result.dutyPa!)} Pa</b>
   <span>{result.rows.length===1?'One outlet · no balancing needed':'Critical path · '+analysis.critical+' · no added loss'}</span>
  </div>
  {#if canCompare}
   <p>Predicted open flow and design flow at the same total. Values are in {unit}.</p>
  {/if}
  {#each result.rows as row (row.id)}
   <div class="outlet">
    <div class="headline"><b>{row.id}</b><strong>{row.trimPa?'Add '+decimals(row.trimPa)+' Pa':'No change'}</strong></div>
    {#if row.unbalancedFlow!==undefined}
     <div class="flow">Open <i style:width={100*row.unbalancedFlow/max+'%'}></i><b>{flow(row.unbalancedFlow)}</b></div>
    {/if}
    <div class="flow">Design <i class="design" style:width={100*row.flow/max+'%'}></i><b>{flow(row.flow)}</b></div>
    <small>Equivalent outlet K · {row.trimK>0&&row.trimK<.0005?'<0.001':row.trimK.toFixed(3)}</small>
   </div>
  {/each}
  <p>These are resistance targets at each outlet. Verify flows on site and use an approved balancing method for your exhaust. K does not specify a hardware setting.</p>
  {#if !result.issue}
   {#if dirty}<p>Apply changes to export this schedule.</p>
   {:else}<button onclick={()=>download('balance',()=>balanceCSV(site,analysis,result))}>Export balance CSV</button>{/if}
  {/if}
 {/if}
{/if}
<style>
 .summary{display:grid;gap:3px;background:#edf5f3;color:#16483f;padding:11px;border-radius:8px}
 .summary b{font-size:16px}
 .switch{display:grid;grid-template-columns:1fr 1fr;gap:6px}
 button{border:1px solid #bac9c9;color:#152124;background:white;min-width:0;border-radius:8px;padding:6px;min-height:44px;cursor:pointer;font:600 14px system-ui}
 button[aria-pressed=true]{background:#182123;color:white;border-color:#182123}
 .outlet{display:grid;gap:5px;border-bottom:1px solid #dae4e3;padding:1px 0 10px;font-variant-numeric:tabular-nums}
 .headline{display:flex;align-items:center;justify-content:space-between}
 .flow{display:grid;grid-template-columns:48px minmax(0,1fr) auto;align-items:center;gap:8px;font-size:13px}
 .flow b{min-width:70px;text-align:right}
 i{display:block;background:#8a999f;height:7px;border-radius:3px}i.design{background:#146758}
 small,p{margin:0;letter-spacing:normal;font:13px system-ui;color:#46595b;line-height:1.5}
</style>
