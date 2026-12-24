<script lang="ts">
 import {compareReceipts,type Receipt} from '../sdk/review-receipt'
 import {saveReport} from './reports'
 let {local}:{local:Receipt}=$props()
 let result=$state(''),picker:HTMLInputElement,request=0
 async function compare(){
  const file=picker.files?.[0],id=++request
  picker.value='';result=''
  if(!file)return
  try{
   if(file.size>16000)throw Error('Choose a receipt below 16 KB.')
   const text=await file.text()
   if(request!==id)return
   const row=compareReceipts(local,text)
   result=(row.agree?'Readings agree.':'Readings differ.')+' Extent Δ '+row.extentDeltaMm.toPrecision(5)+
    ' mm · gap Δ '+row.gapDeltaMm.toPrecision(5)+' mm · other session '+row.seconds+' s · time Δ '+row.timeDeltaS.toFixed(1)+' s'
  }catch(e){if(request===id)result=(e as Error).message}
 }
</script>
<details>
 <summary>Compare review sessions</summary>
 <p>Exchange receipts for this package. Includes revision, part IDs, file fingerprints, limits, mesh readings and time since opening the panel. No model or comment. Reviewer and device identities are unverified.</p>
 <button onclick={()=>saveReport('KerfMesh-receipt.json',local)}>Save receipt</button>
 <input hidden type="file" accept=".json" bind:this={picker} onchange={compare}/>
 <button onclick={()=>picker.click()}>Compare receipt</button>
 <p role="status">{result}</p>
</details>
<style>
 summary,button{font:inherit;color:inherit;padding:10px;cursor:pointer}
 button{background:var(--canvas);border:1px solid var(--line);margin:2px;border-radius:6px}
 p{line-height:1.5}
</style>
