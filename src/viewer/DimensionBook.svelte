<script lang="ts">
  import { onDestroy } from 'svelte'
  import { saveDimension, dimensionText, dimensionStatus, dimensionsCSV, openDimensions, packDimensions,
    maxDimensions, type DocumentSnapshot, type Renderer, type Reading, type SavedDimension } from '../sdk'
  import { saveReport, downloadBlob } from './reports'
  import { formatLength, savedBadges, type Unit } from './dimensions'

  let {doc,viewer,result,unit,digits,blocked,cutting,tray,count=$bindable(0)}:{
    doc:DocumentSnapshot;viewer:Renderer;result:Reading;unit:Unit;digits:number;blocked:boolean;cutting:boolean;tray:number;count:number
  }=$props()
  let modal:HTMLDialogElement
  let picker=$state.raw<HTMLInputElement>()
  let history=$state.raw<SavedDimension[][]>([[]])
  let cursor=$state(0)
  const rows=$derived(history[cursor])
  const visible=$derived(blocked ? [] : rows.map((d,i)=>({d,i})).filter(({d})=>
    d.shown && d.witnesses.every(w=>!doc.hidden.has(w.part))))
  let points=$state.raw<Reading['markers']>([])
  let width=$state(0),height=$state(0)
  let editing=$state<number>()
  const current=$derived(editing===undefined ? undefined : rows[editing])
  let title=$state(''),note=$state(''),error=$state(''),notice=$state('')
  let nominalMM=$state<number|undefined>(),toleranceMM=$state<number|undefined>()
  let job=$state.raw<AbortController>()
  let opened=$state(false)
  const names=$derived(new Map(doc.parts.map(p=>[p.id,p.name])))
  const format=(mm:number)=>formatLength(mm,unit,digits)+' '+unit
  const methods={minimum:'Minimum',toA:'Perpendicular to A',toB:'Perpendicular to B',common:'Common normal'}
  const badges=$derived(savedBadges({width,height,tray},points,visible.map(({d,i})=>
    (i+1)+' · '+(d.title==='Dimension '+(i+1)?'':d.title.slice(0,14)+(d.title.length>14?'…':'')+' · ')+format(d.distanceMM))))
  $effect(()=>{count=rows.length})
  $effect(()=>{
    points=[]
    viewer.projectDimensions?.(visible.flatMap(({d})=>d.witnesses.map(w=>w.pointM)),value=>points=value)
    return ()=>viewer.projectDimensions?.([])
  })
  onDestroy(()=>job?.abort())

  function edit(i?:number) {
    error=notice=''
    editing=i
    const d=i===undefined ? undefined : rows[i]
    title=d?.title??'Dimension '+(rows.length+1)
    note=d?.note??''
    nominalMM=d?.nominalMM
    toleranceMM=d?.toleranceMM
  }
  export function open(add:boolean) {
    opened=true
    edit(add ? rows.length : undefined)
    modal.showModal()
  }
  function commit(next:SavedDimension[]) {
    if (next.length>maxDimensions) throw Error('Keep up to 100 dimensions per model.')
    history=[...history.slice(0,cursor+1),next].slice(-51)
    cursor=history.length-1
    edit()
  }
  function apply() {
    if (editing===undefined) return
    try {
      const text=dimensionText({title,note,nominalMM,toleranceMM})
      if (editing===rows.length) {
        commit([...rows,saveDimension(doc.parts,result,text,cutting)])
        modal.close()
      } else commit(rows.map((d,i)=>i===editing ? {...d,...text} : d))
    } catch (e) {error=(e as Error).message}
  }
  async function transfer(file?:File) {
    if (job) return
    const controller=new AbortController()
    job=controller
    error=notice=''
    try {
      if (file) {
        const added=await openDimensions(doc.parts,file,controller.signal)
        if (controller.signal.aborted) return
        commit([...rows,...added])
        notice='Added '+added.length+' recorded dimensions. Values have not been remeasured.'
      } else {
        const data=await packDimensions(doc.parts,rows,controller.signal)
        if (!controller.signal.aborted) saveReport('KerfMesh.dimensions.json',data)
      }
    } catch (e) {if (!controller.signal.aborted) error=(e as Error).message}
    finally {if (job===controller) job=undefined}
  }
  function csv() {
    const data=dimensionsCSV(doc.parts,rows)
    downloadBlob('KerfMesh-dimensions.csv',new Blob(['\uFEFF',data],{type:'text/csv;charset=utf-8'}))
  }
</script>

{#if visible.length}
  <svg class="pins" aria-label="Saved dimension markers" width="100%" height="100%" bind:clientWidth={width} bind:clientHeight={height}>
    {#each badges as {a,b,x,y,text,w,index}}
      <g>
        <title>{visible[index].d.title} · {text}</title>
        <path d={`M${a.x} ${a.y} L${b.x} ${b.y} M${(a.x+b.x)/2} ${(a.y+b.y)/2} L${x} ${y}`} stroke="var(--bg)" stroke-width="3"/>
        <path d={`M${a.x} ${a.y} L${b.x} ${b.y} M${(a.x+b.x)/2} ${(a.y+b.y)/2} L${x} ${y}`} stroke="var(--fg)" stroke-width="1"/>
        {#each [a,b] as p}<circle cx={p.x} cy={p.y} r="3" fill="var(--fg)" stroke="var(--bg)"/>{/each}
        <rect x={x-w/2} y={y-11} width={w} height="22" rx="5" fill="var(--fg)"/>
        <text {x} y={y+4} text-anchor="middle" fill="var(--bg)">{text}</text>
      </g>
    {/each}
  </svg>
{/if}
<dialog aria-label="Saved dimensions" bind:this={modal} onclose={()=>{opened=false;job?.abort();job=undefined}}>
  {#if opened}
    <div class="heading">
      <h2>{editing===undefined ? 'Saved dimensions' : editing===rows.length ? 'Save dimension' : 'Edit dimension'}</h2>
      <button aria-label="Close dimensions" onclick={()=>modal.close()}>×</button>
    </div>
    <p>{doc.name} · {rows.length} / {maxDimensions} saved in this session</p>
    {#if error}<p role="alert">{error}</p>{/if}
    {#if notice}<p role="status">{notice}</p>{/if}
    {#if editing!==undefined}
      <form onsubmit={e=>{e.preventDefault();apply()}}>
        <b>{format(current?.distanceMM??result.mm??0)} · {methods[current?.method??result.method??'minimum']}</b>
        <label>Dimension title<input maxlength="64" required bind:value={title} /></label>
        <label>Note<textarea rows="2" maxlength="500" bind:value={note}></textarea></label>
        <div class="limits">
          <label>Nominal (mm)<input type="number" min="0" step="any" placeholder="Optional" bind:value={nominalMM} /></label>
          <label>± Tolerance (mm)<input type="number" min="0" step="any" placeholder="Optional" bind:value={toleranceMM} /></label>
        </div>
        <p>Limits use mm. Save JSON before closing or replacing the model to keep your annotations.</p>
        <div class="line">
          <button type="button" onclick={()=>edit()}>All dimensions</button>
          <button class="primary" type="submit">{current?'Apply changes':'Add dimension'}</button>
        </div>
      </form>
    {:else}
      <div class="line">
        <button disabled={!!job || !cursor} onclick={()=>{cursor--;edit()}}>Undo</button>
        <button disabled={!!job || cursor===history.length-1} onclick={()=>{cursor++;edit()}}>Redo</button>
        <input type="file" hidden accept=".json" aria-label="Dimensions file" bind:this={picker}
          onchange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f) void transfer(f)}} />
        <button disabled={!!job} onclick={()=>picker?.click()}>Open JSON</button>
        <button disabled={!!job || !rows.length} onclick={()=>transfer()}>Save JSON</button>
        <button class="primary" disabled={!!job || !rows.length} onclick={csv}>Export CSV</button>
        {#if job}<button onclick={()=>job?.abort()}>Cancel</button>{/if}
      </div>
      <div class="list">
        {#each rows as d,i}
          <div class="item">
            <div class="line"><b>{i+1} · {d.title}</b><strong>{format(d.distanceMM)}</strong></div>
            <p>{d.witnesses.map(w=>names.get(w.part)).join(' ↔ ')} · {methods[d.method]}{d.extended?' on extension':''}{d.sectioned?' · Section active at capture':''}</p>
            <p>{d.provenance.source==='mesh'?'Mesh estimate':d.provenance.kernel+' · tolerance '+d.provenance.toleranceMetres+' m'}
              {#if d.nominalMM!==undefined} · {d.nominalMM} ± {d.toleranceMM} mm · <b>{dimensionStatus(d)}</b>{/if}
            </p>
            {#if d.note}<div class="note">{d.note}</div>{/if}
            <div class="line">
              <button disabled={!!job} onclick={()=>edit(i)}>Edit</button>
              <button disabled={!!job} onclick={()=>commit(rows.map((row,k)=>k===i ? {...row,shown:!row.shown} : row))}>{d.shown?'Hide label':'Show label'}</button>
              <button disabled={!!job} onclick={()=>commit(rows.filter((_,k)=>k!==i))}>Remove</button>
            </div>
          </div>
        {:else}
          <p>Pick two features in Measure and choose Save, or open an existing dimensions file.</p>
        {/each}
      </div>
      <p>Save JSON before leaving this model. Open JSON adds recorded values to the list. Check critical readings against the original. At limit means a margin below 0.0005 mm in magnitude.</p>
    {/if}
  {/if}
</dialog>

<style>
  .pins { position:absolute; inset:0; pointer-events:none; font:12px Arial; font-variant-numeric:tabular-nums }
  dialog { width:min(510px,96vw); padding:18px; background:var(--bg); color:var(--fg); border:1px solid var(--line); border-radius:16px; max-height:90dvh; overflow:auto; overflow-wrap:anywhere }
  dialog::backdrop { background:#0006 }
  .heading,.line { display:flex; align-items:center; gap:6px; flex-wrap:wrap }
  .heading,.item .line:first-child,form .line { justify-content:space-between }
  h2 { font-size:19px; letter-spacing:-.5px; margin:0 }
  button { font-size:12px; padding:8px 10px; border:1px solid var(--line) }
  .heading button { font-size:20px; padding:3px 9px }
  strong { font-size:16px; font-variant-numeric:tabular-nums; letter-spacing:0 }
  p { margin:6px 0 12px; color:var(--muted); font-size:12px; line-height:1.45 }
  [role=alert],p b { color:var(--fg); font-weight:bold }
  form { display:grid; min-width:0; gap:12px; margin-top:16px }
  label { all:unset; display:grid; gap:6px; min-width:0; font-size:13px }
  label input,textarea { padding:10px; width:100%; min-width:0; font:inherit; color:inherit; border-radius:7px; background:var(--canvas); border:1px solid var(--line); cursor:text }
  .limits { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px }
  .list { max-height:47dvh; overflow:auto; margin-top:12px; border-block:1px solid var(--line) }
  .item { padding:12px 2px }
  .item + .item { border-top:1px solid var(--line) }
  .item p { margin:4px 0 }
  .note { white-space:pre-wrap; margin-top:8px }
  .item .line:last-child { margin-top:8px }
</style>
