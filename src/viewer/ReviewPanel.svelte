<script lang="ts">
  import Quantity from '../sdk/ui/Quantity.svelte'
  import { onDestroy, tick, untrack } from 'svelte'
  import { openReview, packReview, type ReviewView, type Section, checkStaticGap, reviewInputs, reviewResult, type DocumentSnapshot, type Renderer,
    type ReviewResult, type ReviewLimits, type XYZ } from '../sdk'
  import ReceiptPanel from './Receipt.svelte'
  import {receipt,type Receipt} from '../sdk/review-receipt'
  import { saveReport } from './reports'

  let {doc,viewer,selected,example,section,warning,visibility,restore,toggleSection,mark,close}:{
    doc:DocumentSnapshot;viewer:Renderer;selected:string;example:boolean
    section?:Required<Section> & {offsetMM:number};warning?:string
    restore:(view:ReviewView)=>DocumentSnapshot
    visibility:(hidden:Set<string>)=>void;toggleSection:()=>void
    mark:(ends?:[XYZ,XYZ])=>void;close:()=>void
  }=$props()

  const start=performance.now()
  let proof=$state.raw<Receipt>()
  const visible=$derived(doc.parts.filter(p=>!doc.hidden.has(p.id)))
  const defaults=untrack(()=>{
    const a=example ? visible.find(p=>p.name==='Roller 5') : visible.find(p=>p.id===selected)
    const first=a ?? visible[0]
    const second=example ? visible.find(p=>p.name==='Roller 6') : visible.find(p=>p!==first)
    return {a:first?.id ?? '',b:second?.id ?? '',sample:example}
  })
  let a=$state(defaults.a), b=$state(defaults.b)
  let revision=$state(defaults.sample?'A':'')
  let axis=$state<ReviewLimits['axis']>(defaults.sample?'z':'x')
  let nominal=$state<number|undefined>(defaults.sample?200:undefined)
  let tolerance=$state<number|undefined>(defaults.sample ? 0.1 : undefined)
  let minimum=$state<number|undefined>(defaults.sample?7.5:undefined)
  let previous=$state.raw<Set<string>>()
  let job=$state.raw<AbortController>()
  let results=$state.raw<HTMLDivElement>()
  let message=$state('')
  let comment=$state('')
  let packageFile:HTMLInputElement
  let restored:DocumentSnapshot|undefined
  let notice=$state('')
  let operation=$state('check')
  let alertBox=$state.raw<HTMLParagraphElement>()
  let record=$state.raw<ReviewResult & {elapsedSeconds:number;checkedAt:string}>()
  const valid=$derived(a!==b && visible.some(p=>p.id===a) && visible.some(p=>p.id===b))
  const extent=$derived(valid ? viewer.size(a)['xyz'.indexOf(axis)] : undefined)
  const isolated=$derived(valid && visible.length===2)
  const fmt=(v:number)=>v.toFixed(3)+' mm'
  const signed=(v:number)=>Math.abs(v)<.0005 ? '≈ 0.000 mm' : (v>0?'+':'')+fmt(v)

  function invalidate() {
    job?.abort()
    job=undefined
    record=proof=undefined
    message=notice=''
    mark()
  }
  $effect(()=>{
    if (doc!==restored) untrack(invalidate)
    restored=undefined
  })
  onDestroy(()=>{job?.abort();mark()})

  function isolate() {
    if (previous) {
      visibility(previous)
      previous=undefined
    } else if (valid) {
      previous=new Set(doc.hidden)
      visibility(new Set(doc.parts.filter(p=>p.id!==a && p.id!==b).map(p=>p.id)))
    }
  }

  async function run() {
    invalidate()
    operation='check'
    const controller=new AbortController()
    job=controller
    const snapshot=doc
    try {
      if (!valid || extent===undefined) throw Error('Choose two different visible parts.')
      const limits=reviewInputs({axis,nominalMM:nominal??NaN,toleranceMM:tolerance??NaN,minimumMM:minimum??NaN})
      const gap=await checkStaticGap(visible,[a,b],controller.signal)
      if (controller.signal.aborted || snapshot!==doc || job!==controller) return
      record={...reviewResult(limits,[a,b],extent,gap),
        elapsedSeconds:Math.round((performance.now()-start)/100)/10,checkedAt:new Date().toISOString()}
      mark(gap.ends)
      await tick()
      results?.scrollIntoView({block:'nearest'})
    } catch (e) {
      if (!controller.signal.aborted) message=e instanceof Error?e.message:'Check failed.'
    } finally {
      if (job===controller) job=undefined
    }
  }

  async function transfer(file?:File) {
    if (job) return
    message=notice=''
    const snapshot=doc
    const controller=new AbortController()
    const {signal}=controller
    operation=file?'opening':'saving'
    job=controller
    try {
      if (file) {
        const {draft,result,packet}=await openReview(snapshot.parts,revision,file,signal,async ({pair,limits},signal)=>{
          const size=viewer.size(pair[0])['xyz'.indexOf(limits.axis)]
          const gap=await checkStaticGap(snapshot.parts,pair,signal)
          return reviewResult(limits,pair,size,gap)
        })
        const checkedAt=new Date().toISOString(),elapsedSeconds=Math.round((performance.now()-start)/100)/10
        const check=await receipt(packet,result,elapsedSeconds)
        if (signal.aborted || snapshot!==doc) return
        restored=restore(draft)
        previous=restored===snapshot ? undefined : new Set(snapshot.hidden)
        a=draft.pair[0]
        b=draft.pair[1]
        axis=draft.limits.axis
        nominal=draft.limits.nominalMM
        tolerance=draft.limits.toleranceMM
        minimum=draft.limits.minimumMM
        comment=draft.comment
        record={...result,elapsedSeconds,checkedAt}
        proof=check
        mark(result.clearance.witnessesM)
        notice='View restored and measurements rechecked.'
      } else {
        if (!record || !valid || !viewer.reviewCamera) throw Error('Check the two parts before saving.')
        const data=await packReview(snapshot.parts,{pair:[a,b],limits:record.limits,revision,comment,
          camera:viewer.reviewCamera(),hidden:[...snapshot.hidden],cut:section??null},record,signal)
        const check=await receipt(data,record,record.elapsedSeconds)
        if (signal.aborted || snapshot!==doc) return
        proof=check
        saveReport('KerfMesh.kmreview.json',data)
        notice='Review prepared. Share the model separately.'
      }
    } catch (e) {
      if (!signal.aborted) message=e instanceof Error ? e.message : 'Cannot process review.'
    } finally {
      if (job===controller) {
        job=undefined
        await tick()
        if (message) alertBox?.scrollIntoView({block:'nearest'})
        else if (file) results?.scrollIntoView({block:'start'})
      }
    }
  }

  function download() {
    if (!record || !valid) return
    saveReport('KerfMesh-inspection.json',{
      version:1,model:doc.name,sourceRevision:revision.trim()||null,viewRevision:doc.revision,
      parts:[a,b].map(id=>({id,name:doc.parts.find(p=>p.id===id)?.name})),
      sectionAtExport:section??null,isolatedAtExport:isolated,previewWarning:warning,
      scope:'World-axis extent of A and full mesh surface gap at rest. No solid containment test.',
      ...record,
    })
  }
</script>

<div class="review" role="region" aria-label="Inspection review">
  <div class="top"><strong>Inspection review</strong><button aria-label="Close review" onclick={close}>×</button></div>
  <div class="body">
    <div class="model">{doc.name}</div>
    <div class="meta">View R{doc.revision} · Mesh estimates · mm</div>
    {#if warning}<p>{warning}</p>{/if}
    <form oninput={invalidate} onchange={invalidate} onsubmit={e=>{e.preventDefault();if (!job) void run()}}>
      <label class="revision">Source revision<input type="text" placeholder="Unknown" maxlength="80" bind:value={revision} /></label>
      <input hidden type="file" accept=".json" aria-label="Review package file" bind:this={packageFile}
        onchange={e=>{
          e.stopPropagation()
          const file=e.currentTarget.files?.[0]
          e.currentTarget.value=''
          if (file) void transfer(file)
        }} oninput={e=>e.stopPropagation()} />
      <button class="export" type="button" disabled={!!job} onclick={()=>packageFile.click()}>Open review package</button>
      <label>Part A<select bind:value={a} onchange={()=>comment=''}>
        {#each visible as part}<option value={part.id}>{part.name} · {part.id}</option>{/each}
      </select></label>
      <label>Part B<select bind:value={b} onchange={()=>comment=''}>
        {#each visible as part}<option value={part.id}>{part.name} · {part.id}</option>{/each}
      </select></label>
      {#if !valid}<p>Choose two different visible parts.</p>{/if}
      <div class="pair">
        <button type="button" disabled={!previous && (!valid || isolated)} onclick={isolate}>{previous?'Restore view':'Isolate pair'}</button>
        <button type="button" aria-pressed={!!section} class={{active:!!section}} onclick={toggleSection}>{section?'End section':'Section Z'}</button>
      </div>
      {#if section}<p>{section.axis.toUpperCase()} cut at {fmt(section.offsetMM)} · Checks use both whole parts.</p>{/if}
      <div class="extent">
        <label>Extent of A<select aria-label="Dimension axis" bind:value={axis}>
          <option value="x">X</option><option value="y">Y</option><option value="z">Z</option>
        </select></label>
        <b>{extent===undefined?'—':fmt(extent)}</b>
      </div>
      <div class="pair">
        <label>Nominal<Quantity name="Nominal" unit="mm" bind:value={nominal}>
          <input type="text" role="spinbutton" inputmode="decimal" step="any" required min="0" aria-label="Nominal (mm)" placeholder="Size"/>
        </Quantity></label>
        <label>± Tol.<Quantity name="Tolerance" unit="mm" bind:value={tolerance}>
          <input type="text" role="spinbutton" inputmode="decimal" step="any" required min="0" aria-label="Tolerance (mm)" placeholder="mm"/>
        </Quantity></label>
      </div>
      <label>Minimum gap<Quantity name="Minimum gap" unit="mm" bind:value={minimum}>
        <input type="text" role="spinbutton" inputmode="decimal" step="any" required min="0" aria-label="Minimum gap (mm)" placeholder="Required clearance"/>
      </Quantity></label>
      {#if job}
        <button type="button" onclick={()=>{job?.abort();job=undefined}}>Cancel {operation}</button>
      {:else}
        <button class="primary" type="submit" disabled={!valid}>Check dimensions &amp; gap</button>
      {/if}
    </form>
    {#if message}<p bind:this={alertBox} role="alert">{message}</p>{/if}
    {#if record}
      <div class="results" role="status" bind:this={results}>
        <div>Extent {axis.toUpperCase()} <b>{fmt(record.dimension.extentMM)}</b></div>
        <p>{record.dimension.comparison} · Δ {signed(record.dimension.deviationMM)}</p>
        <div>Surface gap <b>{fmt(record.clearance.gapMM)}</b></div>
        <p>{record.clearance.comparison} · Margin {signed(record.clearance.marginMM)}</p>
        <span>Review time {record.elapsedSeconds.toFixed(1)} s</span>
      </div>
      {#if proof}{#key proof}<ReceiptPanel local={proof}/>{/key}{/if}
      <button class="export" onclick={download}>Save inspection JSON</button>
    {/if}
    {#if viewer.reviewCamera && viewer.restoreCamera}
      <div class="handoff">
        <strong>Review handoff</strong>
        {#if notice}<p role="status">{notice}</p>{/if}
        <p>Use the same model and source revision to reopen a package. The model stays separate.</p>
        <label>Comment for this pair
          <textarea rows="3" maxlength="2000" placeholder="What should the reviewer check?"
            bind:value={comment} disabled={!!job} oninput={()=>{notice=message='';proof=undefined}}></textarea>
        </label>
        <button class="export" disabled={!!job || !record || !revision.trim() || !comment.trim()}
          onclick={()=>transfer()}>Save review package</button>
        {#if !record || !revision.trim() || !comment.trim()}<p>Enter a revision, check both parts and add a comment to save the view.</p>{/if}
      </div>
    {/if}
    <p>At limit means within 0.0005 mm of the threshold. World-axis size and closest surfaces use the display mesh, including for STEP. Mesh accuracy is unknown. A gap cannot rule out containment.</p>
  </div>
</div>

<style>
  .review { grid-area:1/1/-1/-1; display:flex; flex-direction:column; flex:1; min-width:0; min-height:0; font-size:12px; font-variant-numeric:tabular-nums }
  .top,.extent,.results div { display:flex; justify-content:space-between; align-items:center; gap:6px }
  .top { flex:none; padding-bottom:6px; border-bottom:1px solid var(--line) }
  .top strong { font-size:16px; letter-spacing:-.35px }
  .top button { font-size:20px; padding:2px 9px }
  .body { overflow:auto; padding:10px 4px 6px; scrollbar-width:thin; min-height:0 }
  .model { font-weight:600; overflow-wrap:anywhere; font-size:14px }
  .meta,p,span { color:var(--muted); line-height:1.4; margin:5px 0 }
  form { display:grid; gap:9px; margin-top:12px }
  label { all:unset; box-sizing:border-box; display:grid; gap:4px; min-width:0; font-size:12px; color:var(--muted); max-width:none }
  .handoff { margin:12px 0; padding:12px 0; border-block:1px solid var(--line) }
  .handoff strong { font-size:14px; letter-spacing:0 }
  textarea { font:inherit; resize:vertical; margin:2px 0 8px }
  input,select,textarea,.pair button,.export { --km-input-height:calc(1lh + 18px); border:1px solid var(--line); background-color:var(--canvas); color:var(--fg); border-radius:6px; padding:8px; font-size:12px; min-width:0; width:100%; cursor:auto }
  select { padding-right:29px; text-overflow:ellipsis }
  select,.pair button,.export { cursor:pointer }
  .revision,.extent label { display:flex; gap:10px; align-items:center; white-space:nowrap }
  .revision input { flex:1 }
  .pair { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px }
  .pair button { padding:9px 2px }
  .pair button.active,.pair button:enabled:hover,.export:hover { color:var(--bg); background:var(--fg) }
  .extent { flex-wrap:wrap; padding-top:10px; border-top:1px solid var(--line) }
  .extent select { width:54px }
  b { font-size:14px; overflow-wrap:anywhere }
  .results { padding:12px; background:var(--canvas); border-radius:9px; margin:10px 0 }
  .results p { color:var(--fg); margin:4px 0 10px }
  .results div { flex-wrap:wrap }
  .primary { font-size:13px; padding-inline:6px }
</style>
