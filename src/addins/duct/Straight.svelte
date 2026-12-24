<script lang="ts">
 import {straight,type V} from './model'
 import Takeoff from './Takeoff.svelte'
 import Draft from './Draft.svelte'
 let {v}:{v:V}=$props()
 const r=$derived(straight(v)),p=$derived(r.profile)
 const folds=$derived(p.round?[]:[p.width,p.width+p.height,2*p.width+p.height])
 const lines=$derived(v.seam?[...folds,p.perimeterMm]:folds)
</script>
<section>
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
<Takeoff result={r}/>
<style>
 section{display:block;background:white;border-radius:12px;padding:16px}p{font:13px/1.5 system-ui;color:#49585b}
</style>
