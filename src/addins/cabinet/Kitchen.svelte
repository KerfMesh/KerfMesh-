<script lang="ts">
 import {tableCSV,type StudyDoc} from '../../sdk/studies'
 import {kitchen} from './model'
 let {doc}:{doc:StudyDoc}=$props()
 const run=$derived(kitchen(doc))
 function save(){
  if(!run.cost)return
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([tableCSV(run.rows)],{type:'text/csv'}))
  a.download='Kitchen.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
</script>
<h3>Kitchen run · common board and finish</h3>
<p>Set the first unit in Case. All units share the selected thickness, reveal, stock, grain and rates.</p>
<ul>{#each run.units as u}<li>{u.name} · {u.width} × {u.height} × {u.depth} mm · {u.shelves*u.divisions} shelves</li>{/each}</ul>
{#if run.cost}
 <p>{run.cuts.length} panels · {run.sheets} sheets together · {run.separate} separately</p>
 <p>₹{(run.cost.total!/100).toFixed(2)} including three labour allowances. Appliances, worktops and installation excluded.</p>
 {#each run.cost.rows as row}<p>{row.sku} · {+row.net.toFixed(3)} {row.unit} · ₹{(row.cost!/100).toFixed(2)}</p>{/each}
 <button onclick={save}>Export kitchen cuts</button>
 <p>Sheet coordinates include trim. The main report and hardware section cover the individual case only.</p>
{:else}
 <p role="alert">Kitchen estimate withheld. Larger stock needed for {run.oversize.map(p=>p.id).join(', ')}.</p>
{/if}
<style>
 button{cursor:pointer;background:#212526;color:white;border:none;padding:12px;border-radius:7px;font:inherit}
 p,li{line-height:1.45;color:#404852}
</style>
