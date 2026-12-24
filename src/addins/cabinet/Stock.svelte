<script lang="ts">
 import type {Changes} from '../../sdk/studio'
 import {board,same,stockCSV,type Request,type compareStock} from './compare'
 import type {build} from './model'
 let {r,set}:{r:ReturnType<typeof build>;set:(changes:Changes)=>void}=$props()
 let offers=$state.raw<Request['offers']>([])
 let report=$state.raw<ReturnType<typeof compareStock>>(),error=$state('')
 const current=$derived(board(r.v))
 const kept=$derived(offers.some(b=>same(b,current)))
 $effect(()=>{
  const values=r.v,parts=r.panels.parts,choices=offers
  report=undefined;error=''
  let worker:Worker
  try{worker=new Worker(new URL('./stock.worker.ts',import.meta.url),{type:'module'})}
  catch{error='Comparison unavailable on this browser.';return}
  let live=true
  function stop(){live=false;clearTimeout(timer);worker.terminate()}
  function fail(){if(live){error='Comparison unavailable. Check the stock and try again.';stop()}}
  const timer=setTimeout(fail,15000)
  worker.onerror=worker.onmessageerror=fail
  worker.onmessage=({data})=>{
   if(!live)return
   if(!data?.result){fail();return}
   report=data.result;stop()
  }
  try{worker.postMessage({values,parts,offers:choices})}catch{fail()}
  return stop
 })
 function download(){
  if(!report)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([stockCSV(report)],{type:'text/csv'}))
  a.download='Stock-options.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 const money=(n:number)=>'₹'+n.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
</script>
<h3>Sheet purchase options</h3>
<p>Compare board costs for this cut list. Area estimates scale the current rate by sheet area. Enter actual sizes in Stock and prices in Rates, then keep up to four options while this view is open.</p>
<button disabled={kept||offers.length===4} onclick={()=>offers=[...offers,current]}>Keep current option · {offers.length}/4</button>
<button disabled={!report} onclick={download}>Export comparison</button>
{#each offers as b}
 <button onclick={()=>offers=offers.filter(item=>item!==b)}>Remove {b.stockW} × {b.stockH} · {money(b.sheetPrice)}</button>
{/each}
{#if error}<p role="alert">{error}</p>
{:else if !report}<p role="status">Comparing layouts…</p>
{:else}
 <p>Sorted by board cost, then unused area including trim and kerf. Applying a row changes only sheet size and rate. Undo restores the previous stock.</p>
 {#each report.rows as row}
  <div class={{active:row.current}}>
   <b>{row.stock.stockW} × {row.stock.stockH} mm · {row.current?'Current':row.example?'Area estimate':'Kept'}</b>
   <p>{money(row.stock.sheetPrice)} per sheet</p>
   {#if row.totalPaise===null}
    <p>Incomplete · {row.missing.join(', ')} will not fit.</p>
   {:else}
    <strong>{money(row.totalPaise/100)} · {row.sheets} sheets</strong>
    <p>{row.wasteM2?.toFixed(3)} m² unused · {row.cuts} cuts</p>
    {#if !row.current}
     {#if report.current!==null}
      <p>{money(Math.abs(row.totalPaise-report.current)/100)} {row.totalPaise>report.current?'more':row.totalPaise<report.current?'less':'difference'}</p>
     {/if}
     <button onclick={()=>set({...row.stock})}>Use {row.stock.stockW} × {row.stock.stockH} at {money(row.stock.sheetPrice)}</button>
    {/if}
   {/if}
  </div>
 {/each}
{/if}
<style>
 h3{margin:16px 0 6px}
 div{margin:10px 0;padding:12px;border:1px solid #dfe1e4;border-radius:10px}
 div.active{background:#f4f5f6;border-color:#43484c}
 p{color:#474e55;margin:6px 0;line-height:1.5}
 button{font:inherit;min-height:44px;border:1px solid #bbb;border-radius:8px;padding:8px 12px;background:white;color:#222;margin:4px 4px 0 0;cursor:pointer}
 button:disabled{opacity:.55;cursor:default}
</style>
