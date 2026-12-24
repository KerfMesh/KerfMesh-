<script lang="ts">
  import {declarations,duplicates} from '../sdk/exchange-audit'
  import type {Source} from './checkpoint'
  import {download} from './destination'
  import { tick } from 'svelte'
  import { formatFor, guideRevision, searchFormats, stepSchema, type DrawStats, type DocumentSnapshot } from '../sdk'

  let {reading,snapshot,restore,display,backend,stats,fast,setFast,doc,source,scale,companions,warning,issue,step,omitted,choose}:{
    reading:import('../sdk').Reading
    snapshot:()=>Source|undefined;restore:(f:File)=>void;display:string
    fast:boolean;setFast:(enabled:boolean)=>void
    backend:string;stats:()=>DrawStats|undefined
    doc:DocumentSnapshot;source?:File;scale:number;companions:File[];warning?:string
    issue?:{name:string;reason:string};step:boolean;omitted:number;choose:()=>void
  }=$props()
  const labels = {project:'Project',local:'Local mesh',preview:'STEP preview',convert:'Convert externally',
    companion:'Companion',unsupported:'Unsupported'}
  let dialog:HTMLDialogElement, content:HTMLDivElement
  let search=$state.raw<HTMLInputElement>()
  let query=$state(''), report=$state(false)
  let timing=$state.raw<DrawStats>()
  const matches=$derived(searchFormats(query))
  const current=$derived(source && formatFor(source.name))
  const unit=$derived(scale===.001?'mm':scale===.01?'cm':scale===.0254?'in':'m')
  const info=$derived.by(()=>{
    if (!report) return
    const groups=new Set<string>()
    let triangles=0, appearances=0
    for (const p of doc.parts) {
      triangles+=p.positions.length/9
      if (p.appearance) appearances++
      for (const group of p.groups ?? []) groups.add(group.id)
    }
    return {groups:groups.size,triangles,appearances,...duplicates(doc.parts)}
  })
  let recovery=$state(false)
  function exportStats(){
    const result={version:1,backend,display,pixelRatio:devicePixelRatio,viewport:[innerWidth,innerHeight],timing,
     heapBytes:(performance as Performance&{memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize??null,
     ...info,parts:doc.parts.length,hidden:doc.hidden.size,omitted,
     limits:'Draw submission only. Heap when available is browser-reported, not GPU memory or peak use.'}
    download(new File([JSON.stringify(result,null,2)],'Viewer-performance.json',{type:'application/json'}))
  }
  function size(bytes:number) {
    return bytes<1024 ? bytes+' B' : bytes<1048576 ? (bytes/1024).toFixed(1)+' KiB' : (bytes/1048576).toFixed(2)+' MiB'
  }
  export async function show(details=false,filter='') {
    query=filter
    timing=details ? stats() : undefined
    report=details
    await tick()
    if (!dialog.open) dialog.showModal()
    content.scrollTop=0
    if (!report) search?.focus({preventScroll:true})
  }
</script>

<dialog bind:this={dialog} aria-labelledby="guide-title" onclose={()=>{report=false;query=''}}>
  <div class="heading">
    <div><small>KERFMESH · GUIDE {guideRevision}</small><h2 id="guide-title">File formats &amp; import report</h2></div>
    <button aria-label="Close file guide" onclick={()=>dialog.close()}>×</button>
  </div>
  <div class="switch">
    <button aria-pressed={!report} onclick={()=>show()}>File formats</button>
    <button aria-pressed={report} onclick={()=>show(true)}>Import report</button>
  </div>
  {#if report||recovery}
   <div class="local" hidden={!report}>
    {#if recovery}
     {#await import('./LocalCopies.svelte') then page}
      <page.default {source} {snapshot} restore={f=>{dialog.close();restore(f)}}/>
     {:catch}<p>Local recovery unavailable.</p>{/await}
    {:else}<button onclick={()=>recovery=true}>Viewer recovery</button>{/if}
   </div>
  {/if}
  {#if !report}
    <input bind:this={search} type="search" aria-label="Find a file format" placeholder="Search SOLIDWORKS, .step, or a filename" bind:value={query}
      oninput={()=>content.scrollTop=0} />
    <p class="intro">Models stay on this device. Meshes allow 25 MiB combined and up to 64 companion files.</p>
  {/if}
  <div class="body" bind:this={content}>
    {#if report && info}
      {#if issue}
        <div class="issue">
          <small>LAST ATTEMPT · NOT LOADED</small>
          <h3>{issue.name}</h3>
          <p>{issue.reason}</p>
          <button onclick={()=>show(false,formatFor(issue.name)?issue.name:'')}>Check compatibility</button>
        </div>
      {/if}
      <small>CURRENT MODEL</small>
      <h3>{doc.name}</h3>
      <p>{current?.label ?? 'Built-in sample'} · {current?.route==='preview'?'CAD preview':'Mesh geometry'}</p>
      {#if warning}<p class="issue">{warning}</p>{/if}
      {#if omitted}<p class="issue">Parts omitted from the display · {omitted}</p>{/if}
      <dl>
        {#if source}
          <dt>Model source</dt><dd>{source.name}</dd>
          <dt>Source and companions</dt><dd>{size(companions.reduce((n,f)=>n+f.size,source.size))}</dd>
          {#if current?.route==='preview'}
            {#await stepSchema(source) then schema}
              {#if schema}<dt>Declared schema</dt><dd>{schema}</dd>{/if}
            {:catch}<dt>Declared schema</dt><dd>Unavailable</dd>{/await}
          {/if}
          {#if current?.route==='preview'}
           {#await declarations(source) then hints}
            <dt>STEP declarations{hints.truncated?' · first 512 KiB':''}</dt>
            <dd>Metric units {hints.units.join(', ')||'unknown'} · {hints.conversions} conversions · {hints.colors} RGB records · {hints.occurrences} usages</dd>
            <dt>Interpretation</dt><dd>Counts only. Unit assignments and colours need verification.</dd>
           {:catch}<dt>STEP declarations</dt><dd>Unavailable</dd>{/await}
          {/if}
          <dt>Input units</dt><dd>{current?.route==='preview'?'Read by STEP engine':unit}</dd>
        {/if}
        {#if info.repeated}<dt>Repeated labels</dt><dd>{info.repeated} · {info.ambiguous} duplicate paths</dd>{/if}
        <dt>Parts loaded</dt><dd>{doc.parts.length} · {doc.hidden.size} hidden</dd>
        <dt>Structure groups</dt><dd>{info.groups}</dd>
        <dt>Display triangles</dt><dd>{info.triangles.toLocaleString('en-US')}</dd>
        <dt>Parts with appearance</dt><dd>{info.appearances}</dd>
      </dl>
      {#if reading.witnesses}
       {#await import('./PickComparison.svelte') then compare}
        <compare.default {backend} {display} pair={reading.witnesses}/>
       {:catch}<p>Pick comparison unavailable.</p>{/await}
      {/if}
      {#if companions.length}
        <details><summary>Companion files ({companions.length})</summary>
          {#each companions as file}<p>{file.name} · {size(file.size)}</p>{/each}
        </details>
      {/if}
      {#if timing}
        <div class="performance">
          <button onclick={exportStats}>Export performance JSON</button>
          <small>VIEWPORT PERFORMANCE · {backend}</small>
          <dl>
            <dt>Load to first draw</dt><dd>{timing.firstDrawMs===undefined ? 'Pending' : timing.firstDrawMs.toFixed(1)+' ms'}</dd>
            <dt>Vertex buffers</dt><dd>{size(timing.vertexBytes)}</dd>
            {#if timing.sharedParts}
              <dt>Repeated parts</dt><dd>{timing.sharedParts}</dd>
              {#if timing.instancedParts!==undefined}
                <dt>Instanced parts</dt><dd>{timing.instancedParts}</dd>
                <dt>Instance batches</dt><dd>{timing.instanceDraws}</dd>
              {/if}
            {/if}
            {#if timing.navigationParts}
              <dt>Preview-ready parts</dt><dd>{timing.navigationParts}</dd>
              <dt>Reduced draws</dt><dd>{timing.reducedDraws}</dd>
            {/if}
            {#if timing.drawCalls!==undefined}
              <dt>WebGL draw calls</dt><dd>{timing.drawCalls}</dd>
            {/if}
            {#if timing.medianMs!==undefined && timing.p95Ms!==undefined}
              <dt>Median draw</dt><dd>{timing.medianMs.toFixed(2)} ms</dd>
              <dt>95th percentile</dt><dd>{timing.p95Ms.toFixed(2)} ms</dd>
            {/if}
          </dl>
          {#if timing.sharedParts}
            <p>{backend==='WebGL'?'Shaded view groups matching copies. Selections and section cuts use individual meshes.':'WebGL can draw matching copies together. CPU mode draws each part individually.'}</p>
          {/if}
          {#if timing.navigationParts}
            <label><input type="checkbox" checked={fast} onchange={e=>setFast(e.currentTarget.checked)} />Fast navigation</label>
            <p>Temporarily simplify small repeated parts during orbit, pan and zoom in Shaded view. Measurements always use the full mesh.</p>
          {/if}
          <p>Last {timing.samples} {timing.samples===1?'draw':'draws'} · {backend==='WebGL'?'CPU submission time excludes GPU execution.':'CPU rendering time excludes idle periods.'} Orbit or zoom, then reopen this report to update.</p>
        </div>
      {/if}
      <p>{current?.route==='preview'?'Check the structure against the original assembly. Generic solid labels may replace source names.':'Mesh measurements are estimates. Native CAD features and assembly constraints are unavailable.'}</p>
      <p>Verify a known dimension, part count and placement before using this model for review.</p>
    {:else}
      <details><summary>Local CAD tools · STEP and IGES</summary>
        <p>With the optional KerfMesh Python tools installed, run <code>python tools/cad/km.py inspect part.igs review</code> on a trusted file. Open review/display.glb here for a mesh preview. The separate report.json contains SI topology, placements and native query results. See tools/cad/README.md for feature history and measurements.</p>
      </details>
      {#each matches as f}
        <div class="format">
          <div class="title"><h3>{f.label}</h3><b>{f.route==='preview' && !step?'Hosted only':labels[f.route]}</b></div>
          <code>{f.extensions.map(ext=>'.'+ext).join('   ')}</code>
          <p>{f.guidance}</p>
        </div>
      {:else}
        <h3>No matching format</h3>
        <p>Check the file extension or request a STEP or static GLB export from the designer.</p>
        <button onclick={()=>show()}>Show all formats</button>
      {/each}
    {/if}
  </div>
  <div class="bottom">
    <button onclick={()=>dialog.close()}>Close</button>
    <button class="primary" onclick={()=>{dialog.close();choose()}}>Choose files</button>
  </div>
</dialog>

<style>
  .local{max-height:28dvh;overflow:auto;margin:0 20px;flex-shrink:0}
  dialog { width:min(566px,96vw); max-height:92dvh; padding:0; border:1px solid var(--line);
    border-radius:16px; color:var(--fg); background:var(--bg); overflow:hidden; }
  dialog[open] { display:flex; flex-direction:column }
  dialog::backdrop { background:#0008 }
  .heading,.title,.bottom,.switch { display:flex; align-items:center; justify-content:space-between; gap:8px }
  .heading { padding:18px 20px 12px }
  .heading button { font-size:22px; padding:6px 10px }
  h2 { font-size:clamp(17px,4vw,22px); margin:4px 0 0 }
  h3 { font-size:15px; margin:4px 0; overflow-wrap:anywhere }
  .switch { margin:0 20px 12px; padding:3px; background:var(--canvas); border-radius:9px; gap:2px }
  .switch button { flex:1; background:transparent; color:var(--muted); padding:8px 2px; font-size:13px }
  .switch button[aria-pressed=true] { background:var(--fg); color:var(--bg) }
  input { margin:0 20px; border:1px solid var(--line); border-radius:8px; color:inherit; background:var(--bg); padding:10px; font:inherit; min-width:0 }
  p { margin:6px 0; color:var(--muted); font-size:13px; line-height:1.45; overflow-wrap:anywhere }
  .intro { margin:8px 20px 10px }
  .body { overflow:auto; padding:12px 20px; border-block:1px solid var(--line); overscroll-behavior:contain }
  .format + .format { margin-top:12px; padding-top:12px; border-top:1px solid var(--line) }
  .title b { padding:4px 7px; border-radius:5px; background:var(--canvas); font-size:11px; flex-shrink:0 }
  code { font-size:12px; white-space:pre-wrap }
  .bottom { justify-content:flex-end; padding:10px 16px }
  .issue { margin:0 0 18px; background:var(--canvas); border-left:3px solid var(--fg); padding:12px; border-radius:4px }
  dl { display:grid; grid-template-columns:1fr 1fr; font-size:13px }
  dt,dd { padding:8px 0; margin:0; border-bottom:1px solid var(--line); overflow-wrap:anywhere }
  dd { text-align:right; font-weight:600 }
  .performance { background:var(--canvas); border-radius:9px; padding:14px; margin:14px 0; font-variant-numeric:tabular-nums }
  .performance dl { margin:6px 0 }
  .performance label { display:flex; align-items:center; gap:9px; padding:9px 0; font-size:14px; font-weight:600; cursor:pointer }
  .performance input { margin:0; width:16px; height:16px }
  summary { cursor:pointer; font-size:13px; margin-bottom:10px }
  @media (max-height:480px) {
    .heading { padding:5px 16px }
    .heading small,.intro { display:none }
    .switch,input { margin:0 16px 6px }
    .bottom { padding:4px 12px }
  }
</style>
