<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {onDestroy,untrack} from 'svelte'
 import {screenScans,type CaptureTrial,type Reference} from '../../sdk/scan-accuracy'
 import {Inputs} from '../../sdk/studio'
 import {download} from './format'
 let {docId,reference,rows}:{docId:string;reference:Reference;rows:CaptureTrial[]}=$props()
 let limit=$state<number>(),failure=$state(''),version=0,active=true
 const target=untrack(()=>docId)
 const registry=new Inputs('interior.scan.review',{document:target,revision:()=>version,
  fields:()=>[{id:'limit',scope:'tool',target,label:'Review limit',path:['Interior','Scan room','Check scans'],
   unit:'mm',type:'number',min:1,max:500,step:1,trackable:false}],
  read:()=>limit??0,validate:values=>{
   if(!Number.isInteger(values.limit))throw Error('Enter a whole number of millimetres.')
  },commit:values=>{limit=Number(values.limit);version++},undo(){},redo(){},locate(){}},
  ()=>active&&docId===target)
 onDestroy(()=>active=false)
 const report=$derived(limit&&!failure?screenScans(reference,rows,limit):undefined)
 function edit(value:number){
  failure=''
  try{registry.apply(registry.propose({limit:value}))}
  catch(e){failure=(e as Error).message}
 }
</script>
<section>
 <div class="measure">Review limit
  <Quantity name="Review limit" unit="mm" edit={node=>edit(node.valueAsNumber)}>
   <input aria-label="Review limit (mm)" type="text" role="spinbutton" min="1" step="1" max="500" placeholder="1–500" inputmode="numeric"
   aria-invalid={!!failure}/>
  </Quantity>
 </div>
 <p>Choose your own limit. Each axis uses its largest observed error plus the tape or laser uncertainty. Use at least three independent scans of the same room.</p>
 {#if failure}<p role="alert">{failure}</p>{/if}
 {#if report}
  <div role="status">
   {#each report.rows as row}
    <p>{row.axis} · {row.upperMm===null?'':row.upperMm+' mm · '}{row.state}</p>
   {/each}
   <b>{report.within?'All three axes within the review limit':'Manual review needed'}</b>
  </div>
  {#if reference.uncertaintyMm===null}<p>Set reference uncertainty in room properties before comparing.</p>{/if}
  <p>Verify on site before fabrication. The summary omits dimensions, dates and individual readings.</p>
  <button onclick={()=>download('Scan-review.json',JSON.stringify(report,null,2))}>Export review summary</button>
 {/if}
</section>
<style>
 section{border-block:1px solid #ddd;padding:10px 0;font-size:14px}
 .measure{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;font-weight:600}
 button,input{min-height:44px;border:1px solid #bbb;background:white;color:#222;border-radius:6px;padding:7px}
 .measure :global(.km-value){width:136px}
 input{font-size:16px}
 p{margin:6px 0;line-height:1.45}
 p[role=alert]{color:#9b341b}
</style>
