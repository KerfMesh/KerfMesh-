<script lang="ts">
 import {repeat,type Mark} from './repeat'
 let {first=$bindable(),current,again}:{first?:Mark;current?:Mark;again:()=>void}=$props()
 const review=$derived.by(()=>{
  if(!first||!current)return
  try{return repeat(first,current)}catch(e){return (e as Error).message}
 })
</script>
{#if first}
 <div role="status">
  <b>First reading · {first.reading.source} · {first.reading.metres} m</b>
  {#if typeof review==='string'}<p>{review}</p>
  {:else if review}
   <p>{review.firstMm} → {review.secondMm} mm · Change {review.deltaMm>0?'+':''}{review.deltaMm} mm</p>
   {#if review.mixed}<p>Different methods. Camera values are rounded to 10 mm.</p>{/if}
   <p>Agreement cannot establish accuracy. Apply uses the latest reading, rounded to 10 mm.</p>
  {:else}<p>Measure the same endpoints again. Use a new camera frame or a fresh AR measurement.</p>{/if}
  <button onclick={()=>first=undefined}>Clear first reading</button>
 </div>
{/if}
{#if current}
 <button onclick={()=>{first=current;again()}}>{first?'Repeat from latest':'Compare another reading'}</button>
{/if}
<style>
 div{margin:10px 0;padding:10px;background:#f0f2f3;border-radius:9px}
 p{line-height:1.45;font-size:14px}
 button{min-height:44px;padding:8px 12px;border:1px solid #bbb;border-radius:7px;background:white;color:#222}
</style>
