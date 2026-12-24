<script lang="ts">
 import {comparePicks,type PickReport} from '../sdk/pick-audit'
 import {download} from './destination'
 let {backend,display,pair}:{backend:string;display:string;pair:PickReport['pair']}=$props()
 let input:HTMLInputElement,notice=$state('')
 const current:PickReport=$derived({version:1,backend,display,pair,pixelRatio:devicePixelRatio})
 async function compare(){
  const file=input.files?.[0],source=current
  input.value=''
  if(!file)return
  try{
   if(file.size>24000)throw Error()
   const other=JSON.parse(await file.text())
   if(current!==source)return
   const result=comparePicks(source,other)
   notice='Max endpoint shift '+(result.maxDeviationM*1000).toPrecision(5)+' mm · '+(result.reversed?'reversed picks':'same order')+
    (result.sameBackend?' · same renderer':' · other renderer')+(result.sameDisplay?'':' · display mode differs')
  }catch{notice='Choose a matching pick report for the same occurrences.'}
 }
</script>
<details>
 <summary>Compare measurement picks</summary>
 <p>Contains part IDs and model coordinates. Use the same source, pose and units on both devices. IDs alone cannot confirm model identity.</p>
 <button onclick={()=>download(new File([JSON.stringify(current)],'Measurement-picks.json',{type:'application/json'}))}>Save picks</button>
 <input hidden type="file" accept=".json" bind:this={input} onchange={compare}/>
 <button onclick={()=>input.click()}>Compare saved picks</button>
 <p role="status">{notice}</p>
</details>
<style>summary{cursor:pointer}button{padding:8px;font:inherit;color:inherit;background:var(--canvas);border:1px solid var(--line);border-radius:7px}</style>
