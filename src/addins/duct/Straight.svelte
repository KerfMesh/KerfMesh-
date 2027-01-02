<script lang="ts">
 import type {straight} from './model'
 import Draft from './Draft.svelte'
 let {result}:{result:ReturnType<typeof straight>}=$props()
 const v=$derived(result.v),p=$derived(result.profile)
 const folds=$derived(p.round?[]:[p.width,p.width+p.height,2*p.width+p.height])
 const lines=$derived(v.seam?[...folds,p.perimeterMm]:folds)
</script>
<section aria-label="Straight length sketch">
 <b>2D sketch · one straight length</b>
 <p>Enter the measured length. Check the saved cross-section and supplier rates under Section and Rates.</p>
 {#if p.pipe}
  <Draft title="Pipe elevation" base={v.straightLength*1000} height={p.width} detail={'Purchased pipe · '+v.straightLength+' m · '+p.label}/>
 {:else}
  <Draft title="Unrolled sheet" base={p.blankMm} height={v.straightLength*1000} {lines}
   detail={(p.round?'Circumference '+p.perimeterMm.toFixed(2)+' mm':'Faces '+[p.width,p.height,p.width,p.height].join(' + ')+' mm')+' · '+v.seam+' mm total seam'}/>
  <p>Dashed lines mark nominal face and seam boundaries. Check bend allowances and available stock lengths separately.</p>
 {/if}
 <p>Excludes elbows, supports and room checks. Use Duct run for routing.</p>
</section>
<style>
 section{display:block;background:white;border-radius:12px;padding:16px}p{font:13px/1.5 system-ui;color:#49585b}
</style>
