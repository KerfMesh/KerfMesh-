<script lang="ts">
 import ScanLimit from './ScanLimit.svelte'
 import {collection} from './stock'
 import {onDestroy} from 'svelte'
 import {compareScans,errorSummary,type CaptureTrial} from '../../sdk/scan-accuracy'
 import {referenceRoom,trialFromScan} from './check-scan'
 import {download} from './format'
 import type {Design} from './design'
 let {doc}:{doc:Design}=$props()
 const ref=$derived(referenceRoom(doc))
 let rows=$state.raw<CaptureTrial[]>([]),error=$state(''),picker=$state<HTMLInputElement>()!,token=0
 const report=$derived(ref&&rows.length?compareScans(ref,rows):undefined)
 const fmt=(n:number|null)=>n===null?'—':String(+n.toFixed(2))
 onDestroy(()=>{token++})
 async function load(){
  const files=Array.from(picker.files??[]),i=++token
  picker.value='';error=''
  if(!ref||!files.length)return
  try{
   if(rows.length+files.length>12||files.some(f=>f.size>60000))throw Error('Use up to 12 scan files, each under 60 KB.')
   await collection()
   const input=await Promise.all(files.map(f=>f.text()))
   if(i!==token)return
   const next=[...rows,...input.map(text=>trialFromScan(doc,text))]
   compareScans(ref,next)
   rows=next
  }catch(e){if(i===token)error=(e as Error).message}
 }
 function replace(next:CaptureTrial[]){token++;error='';rows=next}
</script>
<details>
 <summary>Check scans against tape or laser</summary>
 {#if ref}
  <p>{ref.source} · {ref.width} × {ref.depth} × {ref.height} m · Reference uncertainty {ref.uncertaintyMm?ref.uncertaintyMm+' mm':'unknown'}</p>
  <p>Compare independent .kms scans of this same room. Confirm the width axis in every scan. Files stay on this device and the design is unchanged.</p>
  <input hidden type="file" accept=".kms" multiple bind:this={picker} onchange={load}/>
  <button onclick={()=>picker.click()}>Add scans to compare</button>
  {#each rows as row,i}
   {const r=$derived(row.reading)}
   <div>
    <span>{new Date(r.at).toLocaleString()} · {r.source}<br/>{row.swap?r.depth:r.width} × {row.swap?r.width:r.depth} × {r.height} m</span>
    <button aria-pressed={row.swap} onclick={()=>replace(rows.map(a=>a===row?{...a,swap:!a.swap}:a))}>Swap axes</button>
    <button aria-label={'Remove comparison '+(i+1)} onclick={()=>replace(rows.filter(a=>a!==row))}>×</button>
   </div>
  {/each}
  {#if report}
   <table>
    <caption>Largest absolute error · {rows.length} {rows.length===1?'scan':'scans'}</caption>
    <thead><tr><th>Axis</th><th>mm</th><th>%</th><th>SD mm</th><th>Δ mm</th></tr></thead>
    <tbody>
     {#each report.axes as a}
      <tr><th>{a.key}</th><td>{fmt(a.maxAbsoluteMm)}</td><td>{fmt(a.maxPercent)}</td><td>{fmt(a.sdMm)}</td><td>{fmt(a.changeMm)}</td></tr>
     {/each}
    </tbody>
   </table>
   <p>SD is the sample standard deviation. Δ is the last reading minus the first by scan time. Both need two readings. Reference uncertainty is listed separately.</p>
   <ScanLimit docId={doc.id} reference={ref} {rows}/>
   <p>Verify dimensions physically. The report includes measured sizes and times. Closing the scanner clears this comparison.</p>
   <button onclick={()=>download('Scan-errors.json',JSON.stringify(errorSummary(ref!,rows),null,2))}>Export errors only</button>
   <small>Omits room sizes, timestamps and individual readings.</small>
   <button onclick={()=>download('Scan-comparison.json',JSON.stringify(report,null,2))}>Export comparison</button>
   <button onclick={()=>replace([])}>Clear comparison</button>
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
 {:else}
  <p>Enter a rectangular room’s three independent measurements in Design. Set Dimensions from to Tape or Laser. Clear any scan or camera readings by editing those dimensions manually.</p>
 {/if}
</details>
<style>
 details{margin-top:12px;border-top:1px solid #ddd;padding-top:12px}
 summary{cursor:pointer;font-weight:600;line-height:1.5}
 div{display:flex;gap:5px;align-items:center;flex-wrap:wrap;margin:8px 0;font-size:13px}
 span{margin-right:auto}p{font:14px/1.5 system-ui;color:#4a5056}
 button{display:inline-flex;justify-content:center;min-height:42px;padding:8px;border:1px solid #ccc;border-radius:7px;background:white;color:#222;cursor:pointer}
 button[aria-pressed=true]{background:#222;color:white}
 table{width:100%;font-size:12px;font-variant-numeric:tabular-nums;text-align:right}
 caption{text-align:left;padding:10px 0}td,th{border-top:1px solid #ddd;padding:5px 1px}
 p[role=alert]{color:#963718}
</style>
