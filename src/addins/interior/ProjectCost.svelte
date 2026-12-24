<script lang="ts">
 import {collection} from './stock'
 import Cuts from './Cuts.svelte'
 import {projectCost} from '../../sdk/project-cost'
 import {decode,quote,type Design} from './design'
 import {money,download} from './format'
 let {doc,signal,disabled}:{doc:Design;signal:AbortSignal;disabled:boolean}=$props()
 function row(d:Design){
  return {id:d.id,currency:'INR' as const,target:Math.round(d.budget*100),total:quote(d).total,
   supplier:d.pricing.supplier,date:d.date,source:d.pricing.source,adjusted:d.pricing.adjusted}
 }
 let picker:HTMLInputElement,other=$state.raw<ReturnType<typeof row>[]>([]),error=$state(''),busy=$state(false)
 const rows=$derived([row(doc),...other])
 const summary=$derived(projectCost(rows))
 async function select(){
  const files=Array.from(picker.files??[])
  picker.value=''
  if(!files.length)return
  busy=true;error=''
  try{
   if(files.length>12||files.some(f=>f.size>200000))throw Error('Choose up to twelve room files of 200 KB each.')
   await collection()
   const next=await Promise.all(files.map(async f=>row(decode(await f.text()))))
   signal.throwIfAborted()
   projectCost([row(doc),...next])
   other=next
  }catch(e){error=e instanceof SyntaxError?'Invalid project file.':(e as Error).message}
  finally{busy=false}
 }
 function report(){
  const data=[['Room','Supplier','Source','Date','Rates','Target INR','Total INR'],
    ...rows.map((r,i)=>[i+1,r.supplier,r.source,r.date,r.adjusted?'Edited':'As supplied',r.target/100,r.total===null?'Incomplete':r.total/100]),
    ['Project','','','','',summary.target/100,summary.total===null?'Incomplete':summary.total/100]]
  download('Project-budget.csv','\uFEFF'+data.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
 }
</script>
<Cuts {doc}/>
<details>
 <summary>Project budget · {rows.length} {rows.length===1?'room':'rooms'}</summary>
 <p>Combine this design with saved rooms. Each uses its own prices, packs and tax. Export before leaving Budget. The comparison is temporary.</p>
 <input hidden type="file" multiple accept=".kmi" bind:this={picker} onchange={select}/>
 <button class="wide" disabled={disabled||busy} onclick={()=>picker.click()}>Choose other rooms</button>
 {#if error}<p role="alert">{error}</p>{/if}
 {#each rows as r,i}
  <div class="costrow"><div>{i?'Room '+(i+1):'Current room'} <small>{r.supplier} · {r.date}</small></div><b>{money(r.total)}</b></div>
 {/each}
 <div class="costrow">Project total <b>{money(summary.total)}</b></div>
 <p>{summary.variance===null?'Incomplete estimate':money(Math.abs(summary.variance))+(summary.variance<0?' over target':' remaining')}</p>
 <button class="wide" disabled={disabled||busy} onclick={report}>Export project CSV</button>
 {#if other.length}<button class="wide" disabled={busy} onclick={()=>{other=[];error=''}}>Clear other rooms</button>{/if}
</details>
