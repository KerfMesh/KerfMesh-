<script lang="ts">
  import type { Material } from '../sdk'
  import { materials, saveMaterial } from './material-library'
  let { input, use }: {input?:Material;use:(item:Material)=>void}=$props()
  let options=$state.raw<Material[]>([]),selected=$state(''),error=$state(''),notice=$state('')
  const item=$derived(options.find(m=>m.name===selected))
  function update(value?:Material,remove=false) {
    error=notice=''
    try {
      options=value?saveMaterial(localStorage,value,remove):materials(localStorage)
      selected=remove?'':value?.name.trim()??''
      if (value) notice=remove?'Removed from library. Assignments are unchanged.':'Saved on this browser.'
    } catch(e) {
      error=e instanceof Error && !(e instanceof DOMException)?e.message:'Browser storage unavailable.'
    }
  }
</script>
<details ontoggle={e=>{if(e.currentTarget.open)update()}}>
  <summary>Material library</summary>
  <p>Names and densities saved in this browser · {options.length} / 100</p>
  <div>
    <select aria-label="Saved material" bind:value={selected}>
      <option value="">Choose material</option>
      {#each options as m}<option value={m.name}>{m.name} · {m.densityKgM3} kg/m³</option>{/each}
    </select>
    <button disabled={!item} onclick={()=>{if(item){use(item);notice='Draft updated. Choose Apply to keep changes.'}}}>{input?'Use':'Use for included solids'}</button>
    <button disabled={!item} onclick={()=>update(item,true)}>Remove</button>
  </div>
  {#if input}<button disabled={!input.name.trim() || !input.densityKgM3} onclick={()=>update(input)}>Save current material</button>{/if}
  {#if error}<p role="alert">{error}</p>{:else if notice}<p role="status">{notice}</p>{/if}
</details>
<style>
  details { margin:12px 0; font-size:13px }
  summary { cursor:pointer; font-weight:650 }
  p { margin:6px 0; font-size:12px; color:var(--muted) }
  div { display:flex; gap:5px; flex-wrap:wrap; margin-bottom:6px }
  select { min-width:0; max-width:100%; flex:1 1 125px }
  button,select { padding:7px; font-size:12px; border:1px solid var(--line) }
</style>
