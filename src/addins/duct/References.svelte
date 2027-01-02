<script lang="ts">
 import type {run} from './model'
 let {result}:{result:ReturnType<typeof run>}=$props()
</script>
<section aria-label="Local exhaust references">
 <h3>Local exhaust references</h3>
 <p>Compare only the applicable room and operating schedule. These checks use illustrative fan data. They cannot establish code compliance.</p>
 {#each result.rules as rule}
  <details>
   <summary>{rule.edition}</summary>
   <p>{rule.scope}</p>
   <p>Demand {(rule.demandM3s*3600).toFixed(1)} m³/h · Fan {rule.operatingM3s===null?'unavailable':(rule.operatingM3s*3600).toFixed(1)+' m³/h'}</p>
   {#each rule.rows as row}
    <div>
     <strong>{row.use}</strong>
     <p>{row.value} {rule.unit} · {(row.requiredM3s*3600).toFixed(2)} m³/h</p>
     <p>{row.outcome}{row.marginM3s===null?'':' · Fan margin '+(row.marginM3s*3600).toFixed(2)+' m³/h'}</p>
    </div>
   {/each}
   <p>{rule.limits}</p>
   <a href={rule.url} target="_blank" rel="noreferrer">View source ↗</a>
  </details>
 {/each}
 <details>
  <summary>Elbow schedule · {result.fittings.length}</summary>
  {#each result.fittings as elbow}
   <div>{elbow.id} · {elbow.inlet} → {elbow.outlet} · 90° · {result.profile.label}
    <p>X {elbow.x.toFixed(3)} m · Z {elbow.z.toFixed(3)} m · K {elbow.coefficient} · {elbow.lossPa.toFixed(2)} Pa</p>
   </div>
  {:else}<p>No elbows in this run.</p>{/each}
  <p>Centreline positions only. Report includes each fitting and both reference tables.</p>
 </details>
</section>
<style>
 section{display:block;overflow-wrap:anywhere;background:white;border-radius:12px;padding:16px;min-width:0}
 @media(max-width:800px){section{order:1}}
 h3{margin:0}p{color:#444d54;line-height:1.5;margin:6px 0}
 summary{cursor:pointer;padding:12px 0;font-weight:600}
 div,details{border-top:1px solid #ddd;padding:6px 0}
 a{color:#174758;display:inline-block;padding:12px 0}
</style>
