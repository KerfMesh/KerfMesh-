<script lang="ts">
 import type {Studio} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import Stock from './Stock.svelte'
 import Kitchen from './Kitchen.svelte'
 import CutSequence from './CutSequence.svelte'
 import Study from '../../sdk/ui/Study.svelte'
 import {spec,build,library} from './model'
 let {studio,data}:{studio:Studio;data:StudyDoc}=$props()
 let mode=$state('Inside'),error=$state('')
 function exportPreset(doc:StudyDoc){
  try{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([library(doc)],{type:'application/json'}))
   a.download='Cabinet.kmlib';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);error=''
  }catch(e){error=(e as Error).message}
 }
</script>
<Study {studio} {data} {spec}>
 {#snippet children(doc,set)}
  {const r=$derived(build(doc))}
  {const p=$derived(r.panels)}
  {const v=$derived(r.v)}
  {const color=$derived(({Walnut:'#855e49',Oak:'#cba67a',Sage:'#90a592',Stone:'#a7a6a2'} as Record<string,string>)[v.finish])}
  <section>
   <div class="views" role="group" aria-label="View controls"><b>{v.finish} · {v.width} × {v.height} × {v.depth} mm</b>
    {#each ['Inside','Front','Swing','Sheets','Kitchen run','Compare stock','Shelf loads'] as option}
     <button aria-pressed={mode===option} onclick={()=>mode=option}>{option}</button>
    {/each}
   </div>
   {#if mode==='Kitchen run'}
    <Kitchen {doc}/>
   {:else if mode==='Compare stock'}
    <Stock {r} {set}/>
   {:else if mode==='Shelf loads'}
    {#if r.cases}
     {const c=$derived(r.cases)}
     <h3>One shelf · {v.load} kg payload</h3>
     <p>{c.basis} Set the payload under Shelf.</p>
     <p>Largest sag · {c.sag.name} at {c.sag.atMm.toFixed(1)} mm from left. Highest left reaction · {c.left.name}. Highest right reaction · {c.right.name}.</p>
     <div style="overflow:auto">
      <table><thead><tr><th>Position</th><th>Left N</th><th>Right N</th><th>Sag mm</th><th>Moment N·m</th></tr></thead>
       <tbody>{#each c.rows as row}
        <tr><th>{row.name}</th><td>{row.leftN.toFixed(1)}</td><td>{row.rightN.toFixed(1)}</td><td>{row.sagMm.toFixed(2)}</td><td>{row.momentNm.toFixed(2)}</td></tr>
       {/each}</tbody>
      </table>
     </div>
     <p>Export report includes all five cases and balance residuals. No load rating.</p>
    {:else}<p>Add a shelf in Case to compare load positions.</p>{/if}
   {:else if mode==='Sheets'}
    {#key r}<CutSequence result={r}/>{/key}
    <div class="layouts">
     {#each Array(r.nesting.sheets) as _,i}
      <div>
       <p>Sheet {i+1} · {v.stockW} × {v.stockH} mm</p>
       <svg viewBox={'0 0 '+v.stockW+' '+v.stockH} role="img" aria-label={'Sheet '+(i+1)}>
        <rect width={v.stockW} height={v.stockH} fill="#dededa"/>
        {#each r.nesting.cuts.filter(c=>c.sheet===i+1) as c}
         <g transform={'translate('+(c.x+v.margin)+' '+(c.y+v.margin)+')'}>
          <rect width={c.widthMm} height={c.heightMm} fill={color} stroke="#383b40" stroke-width="3"><title>{c.id}</title></rect>
          <text x={c.widthMm/2} y={c.heightMm/2} font-size={Math.min(69,c.widthMm/6)} text-anchor="middle" fill="#161616">{c.id}</text>
         </g>
        {/each}
       </svg>
      </div>
     {/each}
    </div>
    <p>{r.waste.toFixed(3)} m² unused including trim and kerf on allocated sheets. Coordinates in CSV include trim. Locked grain keeps panel length parallel to stock length.</p>
   {:else if mode==='Swing'}
    <svg class="case" viewBox={'-40 -40 '+(v.width+80)+' '+(v.depth+Math.max(p.leaf,v.roomGap)+90)} role="img" aria-label="Door swing in plan">
     <rect width={v.width} height={v.depth} fill={color}/>
     {#if p.pair}
      {#each [0,1] as side}
       <g transform={'translate('+(side?v.width-v.gap:v.gap)+' '+v.depth+') scale('+(side?-1:1)+' 1)'}>
        <path d={'M0 0h'+p.leaf+'a'+p.leaf+' '+p.leaf+' 0 0 1 -'+p.leaf+' '+p.leaf+'Z'} fill="#9ebbbb66" stroke="#344b4e" stroke-width="4"/>
       </g>
      {/each}
     {/if}
     <path d={'M0 '+(v.depth+v.roomGap)+'h'+v.width} stroke="#833e27" stroke-width="7" stroke-dasharray="20 16"/>
    </svg>
    <p>{p.pair?'Nominal 90° radius '+p.leaf+' mm.':'Open front.'} Dashed line marks available space. Handles and hinge geometry excluded.</p>
   {:else}
    <svg class="case" viewBox={'-50 -50 '+(v.width+100)+' '+(v.height+100)} role="img" aria-label="Cabinet elevation">
     <rect width={v.width} height={v.height} fill={color} stroke="#292a2c" stroke-width="4"/>
     {#each Array(v.divisions) as _,i}
      <g transform={'translate('+(v.t+i*(p.bay+v.t))+' '+v.t+')'}>
       <rect width={p.bay} height={v.height-2*v.t} fill="#292725"/>
       {#each p.pins as place}
        <rect y={v.height-place-2*v.t} x="1" width={p.bay-2} height={v.t} fill={color}/>
       {/each}
      </g>
     {/each}
     {#if mode==='Front'&&p.pair}
      {#each [0,1] as side}
       <g transform={'translate('+(side?v.width-v.gap:v.gap)+' '+v.gap+') scale('+(side?-1:1)+' 1)'}>
        <rect width={p.leaf} height={p.leafH} fill={color} stroke="#3d352e" stroke-width="3"/>
        <rect x={p.leaf-52} y={p.leafH/2-62} width="12" height="124" rx="4" fill="#26282b"/>
        {#each p.hinges as z}<circle cx="25" cy={z} r="10" fill="#eee"/>{/each}
       </g>
      {/each}
     {/if}
    </svg>
    <p>Clear opening {+p.bay.toFixed(2)} × {+p.clear.toFixed(2)} mm per cell. Inside depth {p.insideD} mm. Back and fronts use the same board thickness.</p>
   {/if}
  </section>
  <section>
   <details open><summary>Hardware and board allowance</summary>
    {#if r.cost}
     {#each r.cost.rows as row}<p>{row.sku} · {+row.net.toFixed(3)} {row.unit} · ₹{(row.cost!/100).toFixed(2)}</p>{/each}
     <p>Labour · ₹{v.labor}</p>
    {/if}
    {#if p.hinges.length}<p>Hinge centres from door top · {p.hinges.map(n=>+n.toFixed(1)).join(', ')} mm</p>{/if}
    {#if p.pins.length}<p>Shelf undersides from base · {p.pins.map(n=>+n.toFixed(1)).join(', ')} mm. Four pins per shelf.</p>{/if}
    <p>Illustrative layout. Confirm hole offsets, edge build-up, fixings, grain and hardware with the fabricator.</p>
   </details>
   {#if r.shelf}
    <details><summary>Shelf bending · {(r.shelf.peakM*1000).toFixed(2)} mm</summary>
     {#if r.shelf.analysis}
      {const member=$derived(r.shelf.analysis)}
      <p>Moment {member.bending.bendingNm.toFixed(2)} N·m · bending stress {(member.flexurePa/1e6).toFixed(3)} MPa · peak shear {member.shearN.toFixed(1)} N</p>
     {/if}
     <p>Simply supported shelf under its own weight and {v.load} kg at midspan. Each support carries {r.shelf.reactionsN[0].toFixed(1)} N. Linear bending only. {r.source}</p>
    </details>
   {/if}
   <details><summary>Use in Interior Designer</summary>
    <p>Import the .kmlib file in the Interior Library. It retains the outside dimensions, finish and estimated board mass. The Interior preview uses its own door, drawer and prices.</p>
    <button onclick={()=>exportPreset(doc)}>Export cabinet preset</button>
    {#if error}<p role="alert">{error}</p>{/if}
   </details>
  </section>
 {/snippet}
</Study>
<style>
 table{border-collapse:collapse;width:100%;text-align:right;font-variant-numeric:tabular-nums}th,td{white-space:nowrap;padding:10px;border-bottom:1px solid #eee}th:first-child{text-align:left}
 section{display:block;min-width:0;padding:16px;background:white;border-radius:12px}.views{display:flex;gap:6px;flex-wrap:wrap;align-items:center;flex-wrap:wrap}b{margin-right:auto}p{color:#515862;line-height:1.45}svg{width:100%}.case{height:clamp(240px,40vh,520px);margin:12px 0}button,summary{cursor:pointer;padding:9px;font:inherit}button{border:1px solid #ccc;border-radius:7px;background:white;color:#222}button:hover:enabled{border-color:currentColor;background:#f4f5f6}button[aria-pressed=true],button[aria-pressed=true]:hover{background:#202427;color:white}summary{font-weight:600}details+details{border-top:1px solid #ededed}.layouts{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr));gap:12px}
</style>
