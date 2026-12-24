<script lang="ts">
 import {onDestroy} from 'svelte'
 import {studyBeam} from '../../sdk/beam-worker'
 import type {BeamReport} from '../../sdk/beam-report'
 import {download} from './format'
 import type {Item} from './design'
 let {part}:{part:Item}=$props()
 let report=$state.raw<BeamReport>(),error=$state(''),busy=$state(false),job:AbortController|undefined,revision=0
 function cancel(){job?.abort();job=undefined;busy=false}
 onDestroy(cancel)
 async function run(){
  cancel()
  const c=job=new AbortController()
  error='';busy=true;report=undefined
  const area=part.depth*.018
  try{
   const next=await studyBeam({revision:++revision,material:{name:'Illustrative uniform board',densityKgM3:600,areaM2:area,version:'example-1'},
    study:{version:1,id:part.id,units:'SI',spanM:part.width-.054,restraints:['pin','roller'],uniformNpm:600*area*9.80665,
     points:[{atM:(part.width-.054)/2,downN:(part.load??0)*9.80665}],
     section:{modulusPa:6e9,inertiaM4:part.depth*.018**3/12,source:'Assumed example only. No supplier test.'}}},c.signal)
   if(job===c)report=next
  }catch{if(job===c)error='Study unavailable.'}
  finally{if(job===c)cancel()}
 }
</script>
<details>
 <summary>Illustrative shelf study</summary>
 <p>Simply supported 18 mm board · {(part.width-.054).toFixed(3)} m span. Uses self-weight and a centre load equal to the drawer payload ({part.load} kg). Assumed 6 GPa and 600 kg/m³. No strength rating.</p>
 {#if busy}<button onclick={cancel}>Cancel study</button>{:else}<button onclick={run}>Calculate deflection</button>{/if}
 {#if error}<p role="alert">{error}</p>{/if}
 {#if report}
  <svg viewBox="0 0 330 32" role="img" aria-label="Relative deflection from zero to maximum">
   {#each report.bands as band,i}<rect x={i*10} y="0" width="10" height="32" fill={'hsl(198 40% '+(95-band.relative*65)+'%)'}><title>{(band.downM*1000).toFixed(3)} mm</title></rect>{/each}
  </svg>
  <p>Light 0 · Dark peak {(report.peakM*1000).toFixed(3)} mm<br/>Refinement difference {(report.refinementM*1000).toPrecision(3)} mm</p>
  <p>Left / right {report.reactionsN.map(n=>n.toFixed(1)).join(' / ')} N · Bare board first mode {report.firstHz.toFixed(1)} Hz</p>
  <button onclick={()=>report&&download('Shelf-study.json',JSON.stringify(report,null,2))}>Export study</button>
 {/if}
</details>
<style>svg{width:100%;margin-top:8px}</style>
