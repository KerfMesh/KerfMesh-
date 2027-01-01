<script lang="ts">
 import {analyzeAir,type AirAnalysis} from './air-network'
 import type {Site} from './site-plan'
 import {displayFlow} from './air-fields'
 import {fanEdition,referenceDensity,type FanRow} from './fan-curves'
 import {catalogue} from './selection'
 import {screenFans,blowerCSV} from './fan-review'
 import FanPlot from './FanPlot.svelte'
 let {site,analysis,unit,choose,download,dirty}:{
  site:Site;analysis?:AirAnalysis;unit:string;choose:(name:string)=>void
  dirty?:boolean;download?:(name:string,report:()=>string)=>void
 }=$props()
 const a=$derived(analysis??analyzeAir(site))
 const review=$derived(screenFans(site,a))
 const selected=$derived(site.v.fanChoice)
 const flow=(q:number)=>+displayFlow(q,unit).toFixed(1)+' '+unit
 const status={match:'Meets target',outside:'Outside curve',short:'Below target',overload:'Motor overload'}
 function caption(row:FanRow){
  if(row.status!=='match')return status[row.status]
  return row===review.suggested?'Closest match':'Meets target'
 }
</script>
<div class="fans" role="region" aria-label="Manufacturer curves">
 {#if review.issue}
  <p role="status">{review.issue}</p>
  <p>Check Outlets and Losses in Hoods &amp; air.</p>
 {:else if review.pa!==undefined}
  <div class="duty">
   <b>Design · {flow(a.totalFlow)} at {review.pa.toFixed(2)} Pa</b>
   <span>{site.fan?site.v.blower+' included':'Connection excluded · place a blower and recheck'}</span>
  </div>
  {#if !review.suggested}
   <p class="warning" role="status">No catalogue match. Check the duty and request a supplier curve.</p>
  {/if}
  {#if selected!=='Compare'}
   <div class="saved">
    <span>Selected · {selected}</span>
    <button onclick={()=>choose('Compare')}>Clear choice</button>
   </div>
   {#if selected==='Supplier curve'}
    <p>Manual supplier data is separate from these catalogue curves.</p>
   {:else if !review.rows.some(r=>r.name===selected&&r.status==='match')}
    <p class="warning" role="status">Selected blower does not pass this check. Review the model before quoting.</p>
   {/if}
  {/if}
  {#each review.rows as row (row.name)}
   <details open={row===review.suggested||row.name===selected}>
    <summary><b>{row.name}</b><span class={{warning:row.status!=='match'}}>{caption(row)}</span></summary>
    <div class="body">
     <p>Available at design pressure · <b>{row.available===undefined?'Outside range':flow(row.available)}</b></p>
     {#if row.operating}
      <p>Operating point · <b>{flow(row.operating.flow)} at {row.operating.pa.toFixed(2)} Pa</b></p>
      <p>Shaft power · <b>{Math.round(row.operating.shaftW)} W</b> · Motor {+row.motorHP.toFixed(3)} hp</p>
     {:else}<p>Operating point outside the published range.</p>{/if}
     <FanPlot {row} flow={a.totalFlow} pa={review.pa} {unit}/>
     {#if row.status==='match'&&selected!==row.name}
      <button class="use" onclick={()=>choose(row.name)}>Use {row.name}</button>
     {/if}
    </div>
   </details>
  {/each}
  <p>Ranked by least spare flow at design pressure. Check speed control if the operating flow exceeds demand. Confirm mounting, grease service and motor availability with the supplier.</p>
  <details>
   <summary>Curve source &amp; assumptions</summary>
   <div class="body">
    <a href={catalogue+'#page=11'} target="_blank" rel="noreferrer">S&amp;P USA · STXD · {fanEdition} · pp. 11–12</a>
    <p>Type A, free inlet and outlet with birdscreen. Check installed inlet and discharge effects. Shaft power excludes motor losses.</p>
    <p>Reference air {referenceDensity} kg/m³. Pressure and shaft power scale to {site.v.rho} kg/m³. Only values between published points are used.</p>
    <p>Screening assumes balanced flows and a quadratic system curve, including other losses. Check replacement air, controls and fire protection separately.</p>
   </div>
  </details>
  {#if download}
   {#if dirty}<p>Apply changes to export this comparison.</p>
   {:else}<button onclick={()=>download?.('blowers',()=>blowerCSV(site,a))}>Export blower CSV</button>{/if}
  {/if}
 {/if}
</div>
<style>
 .fans,.body{display:grid;grid-template-columns:minmax(0,1fr);gap:9px;min-width:0;font:14px/1.45 system-ui;color:#182123;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
 .duty{display:grid;gap:3px;padding:10px;border-radius:8px;background:#edf5f3;color:#16483f}
 .duty span,p{font-size:13px;margin:0}
 .saved,summary{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px 8px}
 .saved span{flex:1;min-width:115px;font-size:13px}
 .body{padding-bottom:11px}
 details{border-bottom:1px solid #d7e3e2}
 summary{font-weight:600;cursor:pointer;padding:9px 0;min-height:44px;box-sizing:border-box}
 summary span{color:#096452;font-size:13px}
 summary::after{content:'+';margin-left:auto}
 details[open]>summary::after{content:'−'}
 button{min-height:44px;cursor:pointer;border:1px solid #b3c4c4;padding:6px 10px;background:white;color:inherit;border-radius:8px;font:600 14px system-ui}
 button.use{background:#192122;color:white;border-color:#192122}
 a{color:#07574f;padding:10px 0}
 .warning{color:#963e10}
</style>
