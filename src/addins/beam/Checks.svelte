<script lang="ts">
 import {onDestroy} from 'svelte'
 import type {MemberReport} from '../../sdk/member'
 import type {BeamReport} from '../../sdk/beam-report'
 import {studyBeam} from '../../sdk/beam-worker'
 import {display as fmt} from './model'
 let {result,revision,signal}:{result:MemberReport;revision:number;signal:AbortSignal}=$props()
 let active=$state.raw<AbortController>(),report=$state.raw<BeamReport>(),error=$state('')
 function cancel(){active?.abort();active=undefined}
 onDestroy(cancel)
 async function run(){
  cancel()
  const controller=new AbortController()
  active=controller;error='';report=undefined
  signal.addEventListener('abort',cancel,{once:true})
  try{
   signal.throwIfAborted()
   const r=await studyBeam({revision,member:result.input,refine:true},controller.signal)
   if(controller.signal.aborted)return
   if(r.study.id!==result.study.id||!r.refinement)throw Error('Mismatched study.')
   report=r
  }catch{if(!controller.signal.aborted)error='Worker check unavailable. Check the study and try again.'}
  finally{signal.removeEventListener('abort',cancel);if(active===controller)active=undefined}
 }
 function save(){
  if(!report)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
  a.download='Beam-check-r'+revision+'.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
</script>
<section>
 <h3>Deflection convergence</h3>
 <p>Compare six integration grids with the analytical peak. Each edit clears the check.</p>
 {#if active}<button onclick={cancel}>Cancel check</button>
 {:else}<button onclick={run}>Run convergence check</button>{/if}
 {#if error}<p role="alert">{error}</p>{/if}
 {#if report?.refinement}
  {const review=$derived(report.refinement)}
  <button onclick={save}>Download check</button>
  <p role="status">Revision {report.revision} · Analytical peak {fmt(review.referencePeakM*1000)} mm at {fmt(review.referenceAtM*1000)} mm</p>
  <div><table>
   <thead><tr><th>Intervals</th><th>Peak mm</th><th>Max change mm</th><th>Peak difference mm</th></tr></thead>
   <tbody>{#each review.levels as row}
    <tr><td>{row.intervals}</td><td>{fmt(1000*row.gridPeakM)}</td><td>{row.changeM===null?'—':fmt(1000*row.changeM)}</td><td>{fmt(1000*row.peakDifferenceM)}</td></tr>
   {/each}</tbody>
  </table></div>
  <p>{review.source} · rev {review.issue} · {review.limitations}</p>
  {#if report.transient}
   <h3>Step response · pin and roller</h3>
   <p>The same total vertical force is redistributed as a sine wave along the beam and applied instantly. The undamped model starts at rest. Each end carries the same reaction.</p>
   {#each report.transient.cases as item}
    {const last=$derived(item.levels.at(-1)!)}
    {const slider=$derived(item.slider.at(-1)!)}
    <details open={item.input.id==='Full load'}>
     <summary>{item.input.id} · {fmt(item.input.totalN)} N · {fmt(item.modeHz)} Hz</summary>
     <svg viewBox="0 0 600 120" role="img" aria-label="Midspan displacement over one period. Downward positive, scaled to analytical peak">
      <path d="M10 10H590 M10 110H590" stroke="#aaa"/>
      <polyline fill="none" stroke="#146080" stroke-width="2.5" points={item.history.map(s=>[10+580*s.t/item.periodS,10+100*s.q/(item.analyticalPeakM||1)].join(',')).join(' ')}/>
     </svg>
     <p>One period {fmt(1000*item.periodS)} ms · Peak {fmt(1000*item.analyticalPeakM)} mm · Peak per bearing {fmt(item.reactionPeakN)} N</p>
     <p>At {last.steps} steps · Max displacement error {fmt(last.maxErrorM*1e6)} µm · Force imbalance {fmt(last.maxResidualN)} N · Energy drift {fmt(last.maxEnergyDriftJ)} J</p>
     <p>Separate 10 kg slider · Example friction 0.2 · {item.input.horizontalN} N push · {slider.slips?'Sliding':'Sticking'} · Resistance {fmt(slider.frictionN)} N</p>
     <p>Peak bending demand {fmt(item.strength.peakPa/1e6)} MPa. {item.strength.reason}</p>
    </details>
   {/each}
   <p>{report.transient.limitations} Download the check for all four step sizes.</p>
  {/if}
 {/if}
</section>
<style>
 section{background:white;border:1px solid #dedfe2;border-radius:12px;padding:16px;overflow-wrap:anywhere}
 div{overflow:auto}table{width:100%;border-collapse:collapse;text-align:right;font-variant-numeric:tabular-nums}
 td,th{white-space:nowrap;padding:8px;border-bottom:1px solid #ddd}
 summary{padding:12px 0;cursor:pointer;font-weight:600}svg{width:100%}
 h3{margin:0}p{color:#474e55;line-height:1.45}
 button{font:inherit;min-height:44px;background:white;border:1px solid #bbb;color:#191b1e;padding:8px 12px;border-radius:8px;cursor:pointer;margin:4px 4px 4px 0}
</style>
