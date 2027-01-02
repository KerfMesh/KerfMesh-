<script lang="ts">
  import Quantity from '../sdk/ui/Quantity.svelte'
  import { onDestroy, tick, untrack } from 'svelte'
  import DimensionRecovery from './DimensionRecovery.svelte'
  import { revisionSummary, matchesDimension, limitMargin, unitOf, revisionCSV, cadRepairBlock, proposeCadRepair, type BRepSession, proposeRepair, referenceName, type ViewerSnap, saveFeature, type FeatureKind, saveDimension, dimensionText, dimensionStatus, dimensionsCSV, inspectDimensions, remeasureDimensions, type RevisionRow, packDimensions,
    maxDimensions, type DocumentSnapshot, type Renderer, type Reading, type SavedDimension } from '../sdk'
  import { saveReport, downloadBlob } from './reports'
  import { annotationLayout, projectionPlan } from './annotation-layout'
  import { formatArea, formatLength, type Unit } from './dimensions'
  let {projectRows,model,repair=$bindable(),snap,resetPick,doc,viewer,result,unit,digits,blocked,cutting,tray,count=$bindable(0)}:{
    projectRows:SavedDimension[];model?:BRepSession;repair?:SavedDimension;snap:ViewerSnap;resetPick:(kind:ViewerSnap)=>void
    doc:DocumentSnapshot;viewer:Renderer;result:Reading;unit:Unit;digits:number;blocked:boolean;cutting:boolean;tray:number;count:number
  }=$props()
  let modal:HTMLDialogElement
  let picker=$state.raw<HTMLInputElement>()
  let history=$state.raw<SavedDimension[][]>([untrack(()=>projectRows)])
  let cursor=$state(0)
  const rows=$derived(history[cursor])
  export function snapshot() {return rows.slice()}
  const visible=$derived(blocked ? [] : rows.map((d,i)=>({d,i})).filter(({d})=>
    d.shown && d.witnesses.every(w=>!doc.hidden.has(w.part))))
  let points=$state.raw<Reading['markers']>([])
  let width=$state(0),height=$state(0)
  let editing=$state<number>()
  const current=$derived(editing===undefined ? undefined : rows[editing])
  let title=$state(''),note=$state(''),error=$state(''),notice=$state('')
  let nominal=$state<number|undefined>(),tolerance=$state<number|undefined>()
  let angular=$state(false)
  let feature=$state<FeatureKind>()
  const featureNames={length:'Edge length',area:'Face area',radius:'Radius',diameter:'Diameter'}
  const snapNames={edge:'Edge',midpoint:'Midpoint',face:'Face',circle:'Circle',vertex:'Vertex',surface:'Surface',part:'Part'}
  const referenceLabel=(d:SavedDimension)=>d.pair
    ? d.pair.map((ref,i)=>snapNames[ref.snap]+' · '+referenceName(d,i===0?0:1)).join(' ↔ ')
    : referenceName(d,0)
  const symbols={length:'L ',area:'A ',radius:'R ',diameter:'Ø '}
  const choices=$derived(result.single?.choices??[])
  const selected=$derived(choices.find(c=>c.kind===feature))
  const limitUnit=$derived(angular?'°':feature==='area'?'mm²':'mm')
  const featureValue=(kind:FeatureKind,n:number)=>kind==='area'?formatArea(n,unit,digits):format(n)
  const angle=$derived(result.comparison?.angleRad===undefined ? result.angle : result.comparison.angleRad*180/Math.PI)
  const angleNames={lines:'Line angle',planes:'Plane angle',axes:'Axis angle','line-plane':'Line to plane','axis-plane':'Axis to plane'}
  const degrees=(value:number)=>value.toFixed(digits)+'°'
  const value=(d:SavedDimension)=>d.feature?symbols[d.feature]+featureValue(d.feature,d.areaMM2??d.distanceMM):d.angular?degrees(d.angleDegrees!):format(d.distanceMM)
  const plan=$derived(projectionPlan(visible.map(row=>row.d)))
  let job=$state.raw<AbortController>()
  let opened=$state(false)
  let changed=$state.raw<SavedDimension[]>()
  let review=$state.raw<RevisionRow[]>()
  const linked=$derived(changed?.filter(d=>d.link||d.pair).length??0)
  const cadCount=$derived(changed?.filter(d=>d.cad).length??0)
  const hasCad=$derived(changed?.some(d=>d.provenance.source==='brep'))
  let replacing=$state<number>()
  let query=$state(''),filter=$state('')
  let scope=$state<''|'changed'|'outside'|'unresolved'>('')
  const summary=$derived(revisionSummary(review??[]))
  const filtered=$derived(rows.map((d,i)=>({d,i})).filter(({d})=>matchesDimension(d,query,filter,names)))
  function signed(n:number) {return (n>0?'+':'')+(+n.toPrecision(6))}
  let accepted=$state<number[]>([])
  function repairSaved(index:number) {
    if (job || cutting || cadRepairBlock(rows[index],model)) return
    replacing=index
    changed=[rows[index]]
    review=[{before:rows[index],reason:'Pick replacement CAD faces.'}]
    startRepair(0)
  }
  let previousSnap:ViewerSnap
  let repairIndex:number
  function startRepair(i:number) {
    if (!review || cutting || job) return
    const {before}=review[i]
    repairIndex=i
    previousSnap=snap
    error=notice=''
    repair=before
    resetPick(before.provenance.source==='brep'?'cad':before.pair?.[0].snap??(before.feature==='length'?'edge':before.feature==='area'?'face':'circle'))
    modal.close()
  }
  export async function finishRepair(use:boolean,resume=true) {
    if (!repair || !review) return
    const index=repairIndex, before=repair, reading=result
    repair=undefined
    resetPick(previousSnap==='cad' && cutting?'surface':previousSnap)
    if (!resume) return discard()
    opened=true
    modal.showModal()
    if (use) {
      const controller=job=new AbortController()
      try {
        const native=before.provenance.source==='brep'
        if (native && !model) throw Error('Open a STEP model to repair CAD readings.')
        const proposed=native ? await proposeCadRepair(model!,before,reading,controller.signal,cutting)
          : proposeRepair(doc.parts,before,reading,cutting)
        if (controller.signal.aborted || !modal.open) return
        scope=''
        review=review.map((row,i)=>i===index?proposed:row)
        accepted=accepted.filter(i=>i!==index)
        notice=replacing===undefined?'Check the replacement and tick Include to add it.':'Check the new reading before replacing the saved dimension.'
      } catch(e) {
        if (!controller.signal.aborted) error=(e as Error).message
      } finally {if(job===controller) job=undefined}
    }
    tick().then(()=>modal?.querySelector<HTMLElement>('[data-row="'+index+'"]')?.focus())
  }
  function discard() {
    scope=''
    replacing=undefined
    changed=review=undefined
    accepted=[]
    error=notice=''
  }
  async function remeasure() {
    if (!changed || job) return
    const controller=job=new AbortController()
    error=''
    try {
      const proposals=await remeasureDimensions(doc.parts,changed,controller.signal,model)
      if (!controller.signal.aborted) review=proposals
    } catch(e) {
      if (!controller.signal.aborted) error=(e as Error).message
    } finally {if(job===controller) job=undefined}
  }
  function accept() {
    if (!review || job) return
    const added=review.flatMap(({after},i)=>after && accepted.includes(i)?[after]:[])
    if (!added.length) return
    try {
      if (replacing!==undefined) {
        commit(rows.map((d,i)=>i===replacing?added[0]:d))
        discard()
        notice='Replaced one CAD dimension. Undo to restore the original.'
        return
      }
      commit([...rows,...added])
      discard()
      notice=added.length===1?'Added one remeasured dimension. Undo to remove it.':'Added '+added.length+' remeasured dimensions. Undo to remove them.'
    } catch(e) {error=(e as Error).message}
  }
  const names=$derived(new Map(doc.parts.map(p=>[p.id,p.name])))
  const format=(mm:number)=>formatLength(mm,unit,digits)+' '+unit
  const methods={minimum:'Minimum',toA:'Perpendicular to A',toB:'Perpendicular to B',common:'Common normal'}
  const badges=$derived(annotationLayout({width,height,tray},points,plan,format,visible.map(({d,i})=>
    (i+1)+' · '+(d.title==='Dimension '+(i+1)?'':d.title.slice(0,14)+(d.title.length>14?'…':'')+' · ')+(d.angular?'∠ ':'')+value(d))))
  $effect(()=>{count=rows.length})
  $effect(()=>{
    points=[]
    viewer.projectDimensions?.(plan.points,value=>points=value)
    return ()=>viewer.projectDimensions?.([])
  })
  onDestroy(()=>job?.abort())

  function edit(i?:number) {
    error=notice=''
    editing=i
    const d=i===undefined ? undefined : rows[i]
    title=d?.title??'Dimension '+(rows.length+1)
    note=d?.note??''
    angular=!!d?.angular
    feature=d ? d.feature : i===rows.length ? choices[0]?.kind : undefined
    nominal=d?.nominalMM2??d?.nominalDeg??d?.nominalMM
    tolerance=d?.toleranceMM2??d?.toleranceDeg??d?.toleranceMM
  }
  export function open(add:boolean) {
    query=filter=''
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
      const text=dimensionText(feature==='area' ? {title,note,nominalMM2:nominal,toleranceMM2:tolerance}
        : angular ? {title,note,nominalDeg:nominal,toleranceDeg:tolerance}
        : {title,note,nominalMM:nominal,toleranceMM:tolerance})
      if (editing===rows.length) {
        commit([...rows,feature ? saveFeature(doc.parts,result,feature,text,cutting) : saveDimension(doc.parts,result,text,cutting,angular?'angle':'distance')])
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
        const {changed:mismatch,rows:added}=await inspectDimensions(doc.parts,file,controller.signal)
        if (controller.signal.aborted) return
        if (mismatch) {
          changed=added
          return
        }
        commit([...rows,...added])
        notice='Added '+added.length+' recorded dimensions. Values have not been remeasured.'
      } else {
        const data=await packDimensions(doc.parts,rows,controller.signal)
        if (!controller.signal.aborted) saveReport('KerfMesh.dimensions.json',data)
      }
    } catch (e) {if (!controller.signal.aborted) error=(e as Error).message}
    finally {if (job===controller) job=undefined}
  }
  function exportReview() {
    if (!review || job) return
    const report=revisionCSV(review,accepted)
    downloadBlob('KerfMesh-revision.csv',new Blob(['\uFEFF',report],{type:'text/csv;charset=utf-8'}))
  }
  function csv() {
    const data=dimensionsCSV(doc.parts,rows)
    downloadBlob('KerfMesh-dimensions.csv',new Blob(['\uFEFF',data],{type:'text/csv;charset=utf-8'}))
  }
</script>

{#snippet margin(d:SavedDimension)}
  {#each [limitMargin(d)] as result}
    {#if result}
      <p>Deviation {signed(result.deviation)} {result.unit} · Margin <b>{signed(result.margin)} {result.unit}</b></p>
      {#if result.nearSolver}<p><b>Margin is within the distance solver tolerance. Verify in CAD.</b></p>{/if}
    {/if}
  {/each}
{/snippet}

{#if visible.length}
  <svg class="pins" aria-label="Saved dimension markers" width="100%" height="100%" bind:clientWidth={width} bind:clientHeight={height}>
    {#each badges as {a,b,x,y,text,w,index,diagram,arc}}
      <g>
        <title>{visible[index].d.title} · {text}</title>
        {#if diagram}
          <g class="saved-triangle">
            <polygon points={diagram.vertices} fill="var(--fg)" fill-opacity=".06"/>
            {#each ['var(--bg)','var(--fg)'] as ink,j}
              <g fill="none" stroke={ink} stroke-width={j?1:2.5}>
                <path d={diagram.legs} stroke-dasharray="5 3"/>
                {#if diagram.square}<polyline points={diagram.square}/>{/if}
              </g>
            {/each}
            <circle cx={diagram.base.x} cy={diagram.base.y} r="3" fill="var(--bg)" stroke="var(--fg)"/>
            {#each diagram.labels as label}
              <rect x={label.x-label.width/2} y={label.y-10} width={label.width} height="20" rx="4" fill="var(--bg)" stroke="var(--fg)" stroke-width=".7"/>
              <text x={label.x} y={label.y+4} text-anchor="middle" fill="var(--fg)">{label.text}</text>
            {/each}
          </g>
        {/if}
        {#if arc}
          <g class="saved-angle" fill="none">
            <path d={arc} stroke="var(--bg)" stroke-width="3.5"/>
            <path d={arc} stroke="var(--fg)" stroke-width="1.4"/>
          </g>
        {/if}
        <path d={`M${a.x} ${a.y} L${b.x} ${b.y} M${(a.x+b.x)/2} ${(a.y+b.y)/2} L${x} ${y}`} stroke="var(--bg)" stroke-width="3"/>
        <path d={`M${a.x} ${a.y} L${b.x} ${b.y} M${(a.x+b.x)/2} ${(a.y+b.y)/2} L${x} ${y}`} stroke="var(--fg)" stroke-width="1"/>
        {#each [a,b] as p}<circle cx={p.x} cy={p.y} r="3" fill="var(--fg)" stroke="var(--bg)"/>{/each}
        <rect x={x-w/2} y={y-11} width={w} height="22" rx="5" fill="var(--fg)"/>
        <text {x} y={y+4} text-anchor="middle" fill="var(--bg)">{text}</text>
      </g>
    {/each}
  </svg>
{/if}
<dialog aria-label="Saved dimensions" bind:this={modal} onclose={()=>{if (modal.open || repair) return; opened=false;job?.abort();job=undefined;discard()}}>
  {#if opened}
    <div class="heading">
      <h2>{replacing!==undefined ? 'Review CAD repair' : changed ? 'Review changed model' : editing===undefined ? 'Saved dimensions' : editing===rows.length ? 'Save dimension' : 'Edit dimension'}</h2>
      <button aria-label="Close dimensions" onclick={()=>modal.close()}>×</button>
    </div>
    <p>{doc.name} · {rows.length} / {maxDimensions} saved in this session</p>
    {#if error}<p role="alert">{error}</p>{/if}
    {#if notice}<p role="status">{notice}</p>{/if}
    {#if changed}
      <p role="status">{replacing!==undefined?'Your saved reading stays unchanged until you confirm.':'Geometry changed. No readings have been imported.'}</p>
      {#if review}
        <p>Check each part and feature before choosing a result. {hasCad?'Face IDs apply only to the open CAD model.':'The same mesh layout can represent a different feature after an edit.'}</p>
        {#if review.length>1}
          <div class="line" role="group" aria-label="Review results">
            <button aria-pressed={scope===''} onclick={()=>scope=''}>All {review.length}</button>
            <button aria-pressed={scope==='changed'} onclick={()=>scope='changed'}>Changed {summary.changed}</button>
            <button aria-pressed={scope==='outside'} onclick={()=>scope='outside'}>Outside {summary.outside}</button>
            <button aria-pressed={scope==='unresolved'} onclick={()=>scope='unresolved'}>Unresolved {summary.unresolved}</button>
          </div>
          {#if scope}<p>Selections and CSV include hidden rows. Changed uses a 0.0005 threshold in mm, mm² or degrees.</p>{/if}
        {/if}
        <div class="list">
          {#each review as {before,after,reason,manual,cadLabels},i}
            <div class="item" hidden={!!scope && !summary.stats[i][scope]} tabindex="-1" data-row={i}>
              <b>{before.title} · {before.feature?featureNames[before.feature]:before.angular?angleNames[before.angular.kind]:methods[before.method]}</b>
              {#if before.provenance.source==='brep'}
                <p>Original · {before.cad?before.cad.map(r=>r.path.join(' / ')).join(' ↔ '):before.feature?before.witnesses[0].part:before.witnesses.map(w=>w.part).join(' ↔ ')} · {before.provenance.kernel}</p>
                {#if before.provenance.toleranceMetres!==null}
                  <p>Distance solver tolerance · {before.provenance.toleranceMetres} m{#if after} → {after.provenance.toleranceMetres} m{/if}</p>
                  {#if after && after.provenance.toleranceMetres!==null && after.provenance.toleranceMetres>before.provenance.toleranceMetres}
                    <p><b>Solver tolerance increased. Check the new reading before accepting.</b></p>
                  {/if}
                {/if}
              {:else if before.pair || before.link}
                <p>Original · {referenceLabel(before)}</p>
              {/if}
              {#if after}
                {#if cadLabels}
                  <p>{manual?'Manually picked':'Suggested match'} · {cadLabels.join(' ↔ ')} · B-Rep</p>
                {:else}
                  <p>{manual?'Manually picked · ':''}{referenceLabel(after)} · Mesh estimate{after.extended?' · On extension':''}</p>
                {/if}
                <p>Recorded {value(before)} → Current <strong>{value(after)}</strong> · {dimensionStatus(after)}</p>
                <p>Change {signed(summary.stats[i].delta!)} {unitOf(after)}</p>
                {@render margin(after)}
                {#if after.triangle}
                  <p>Offset {format(after.offsetMM!)} · Diagonal {format(after.diagonalMM!)}</p>
                {/if}
                <label class="include"><input type="checkbox" disabled={!!job} value={i} bind:group={accepted} /> Include {before.title}</label>
              {:else}
                <p>Recorded {value(before)} · {before.provenance.source==='brep' ? cadRepairBlock(before,model)??reason : reason}</p>
              {/if}
              {#if before.link || before.pair || !cadRepairBlock(before,model)}
                {#if cutting}<p>Turn off Section to repair references.</p>
                {:else}<button disabled={!!job} onclick={()=>startRepair(i)}>{after?'Pick again':'Repair'}</button>{/if}
              {/if}
            </div>
          {/each}
        </div>
        <div class="line">
          {#if job}
            <span role="status">Checking CAD faces…</span>
            <button onclick={()=>job?.abort()}>Cancel</button>
          {:else}
            <button onclick={discard}>Discard</button>
            <button onclick={exportReview}>Revision CSV</button>
            <button class="primary" disabled={!accepted.length} onclick={accept}>{replacing===undefined?'Add selected ('+accepted.length+')':'Replace saved dimension'}</button>
          {/if}
        </div>
      {:else}
        {#if linked}<p>{linked} of {changed.length} readings have mesh references. Remeasure checks the part, mesh connectivity and boundary.</p>{/if}
        {#if hasCad}
          {#if cadCount}<p>{cadCount} CAD {cadCount===1?'reading has':'readings have'} saved face references. Check suggested faces before adding. Missing or ambiguous matches need manual picks.</p>
          {:else}<p>CAD snapshots need fresh face picks on the revised STEP model.</p>{/if}
        {:else if !linked}<p>These mesh snapshots have no links. Measure the features again on this model.</p>{/if}
        <div class="line">
          {#if job}
            <span role="status">Remeasuring…</span>
            <button onclick={()=>job?.abort()}>Cancel</button>
          {:else}
            <button onclick={discard}>Back</button>
            {#if linked || hasCad}<button class="primary" onclick={remeasure}>{linked || cadCount?'Remeasure':'Review CAD readings'}</button>{/if}
          {/if}
        </div>
      {/if}
    {:else if editing!==undefined}
      <form onsubmit={e=>{e.preventDefault();apply()}}>
        {#if !current && choices.length>1}
          <div class="choices" role="group" aria-label="Annotation type">
            {#each choices as c}
              <button type="button" aria-pressed={feature===c.kind}
                onclick={()=>{if(feature!==c.kind){feature=c.kind;nominal=tolerance=undefined;error=''}}}>
                {featureNames[c.kind]} · {featureValue(c.kind,c.value)}
              </button>
            {/each}
          </div>
        {:else if !current && result.angleReference && angle!==undefined}
          <div class="choices" role="group" aria-label="Annotation type">
            <button type="button" aria-pressed={!angular} onclick={()=>{if(angular){angular=false;nominal=tolerance=undefined;error=''}}}>Distance · {format(result.mm!)}</button>
            <button type="button" aria-pressed={angular} onclick={()=>{if(!angular){angular=true;nominal=tolerance=undefined;error=''}}}>Angle · {degrees(angle)}</button>
          </div>
        {/if}
        {#if feature}
          <b>{featureNames[feature]} · {featureValue(feature,current?.areaMM2??current?.distanceMM??selected?.value??0)}</b>
          <p>{(current?current.provenance.source==='brep':result.single?.kernel) ? 'CAD face property · full face' : 'Mesh estimate · retained geometry'}</p>
        {:else if angular}
          <b>{degrees(current?.angleDegrees??angle!)} · {angleNames[(current?.angular??result.angleReference!).kind]}</b>
        {:else}
          <b>{format(current?.distanceMM??result.mm??0)} · {methods[current?.method??result.method??'minimum']}</b>
        {/if}
        <label>Dimension title<input maxlength="64" required bind:value={title} /></label>
        <label>Note<textarea rows="2" maxlength="500" bind:value={note}></textarea></label>
        <div class="limits">
          <label>Nominal<Quantity name="Nominal" unit={limitUnit} bind:value={nominal}><input aria-label={'Nominal ('+limitUnit+')'} type="text" role="spinbutton" inputmode="decimal" min="0" max={angular?90:undefined} step="any" placeholder="Optional"/></Quantity></label>
          <label>± Tolerance<Quantity name="Tolerance" unit={limitUnit} bind:value={tolerance}><input aria-label={'± Tolerance ('+limitUnit+')'} type="text" role="spinbutton" inputmode="decimal" min="0" step="any" placeholder="Optional"/></Quantity></label>
        </div>
        <p>{angular?'Angles use the smaller unsigned angle, from 0 to 90°.':'Limits use '+limitUnit+'.'} Save a project or JSON before closing or replacing the model to keep your annotations.</p>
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
      {#if rows.length}
        <div class="line find">
          <input type="search" aria-label="Search dimensions" placeholder="Title, note, part or feature" bind:value={query} />
          <select aria-label="Filter dimensions" bind:value={filter}>
            <option value="">All readings</option>
            {#each ['Outside limit','At limit','Within limit','Unchecked','Hidden'] as label}<option>{label}</option>{/each}
          </select>
        </div>
        {#if query || filter}<p>{filtered.length} of {rows.length} shown · Exports include all readings.</p>{/if}
      {/if}
      <div class="list">
        {#each filtered as {d,i}}
          <div class="item">
            <div class="line"><b>{i+1} · {d.title}</b><strong>{value(d)}</strong></div>
            <p>{d.feature?names.get(d.witnesses[0].part):d.witnesses.map(w=>names.get(w.part)).join(' ↔ ')} · {d.feature?featureNames[d.feature]:d.angular?angleNames[d.angular.kind]:methods[d.method]}{d.extended?' on extension':''}{d.sectioned?' · Section active at capture':''}</p>
            {#if d.offsetMM!==undefined && d.diagonalMM!==undefined}
              <p>{d.triangle?.facet?'Plane offset':'Offset'} {format(d.offsetMM)} · Diagonal {format(d.diagonalMM)}{d.triangle?'':' · Legacy values only'}</p>
            {/if}
            <p>{d.cad?'Linked CAD faces':d.pair?'Linked mesh pair':d.link?'Linked mesh feature':'Snapshot'} · {d.provenance.source==='mesh'?'Mesh estimate':d.provenance.kernel+(d.provenance.toleranceMetres===null?' · CAD face property':' · tolerance '+d.provenance.toleranceMetres+' m')}
              {#if d.nominalDeg!==undefined} · {d.nominalDeg} ± {d.toleranceDeg}° · <b>{dimensionStatus(d)}</b>
              {:else if d.nominalMM2!==undefined} · {d.nominalMM2} ± {d.toleranceMM2} mm² · <b>{dimensionStatus(d)}</b>
              {:else if d.nominalMM!==undefined} · {d.nominalMM} ± {d.toleranceMM} mm · <b>{dimensionStatus(d)}</b>{/if}
            </p>
            {@render margin(d)}
            {#if d.note}<div class="note">{d.note}</div>{/if}
            <div class="line">
              {#if !cadRepairBlock(d,model)}
                <button disabled={!!job || cutting} onclick={()=>repairSaved(i)}>Repair CAD</button>
              {/if}
              <button disabled={!!job} onclick={()=>edit(i)}>Edit</button>
              <button disabled={!!job} onclick={()=>commit(rows.map((row,k)=>k===i ? {...row,shown:!row.shown} : row))}>{d.shown?'Hide label':'Show label'}</button>
              <button disabled={!!job} onclick={()=>commit(rows.filter((_,k)=>k!==i))}>Remove</button>
            </div>
          </div>
        {:else}
          <p>{rows.length?'No matching dimensions.':'Pick a feature in Measure and choose Save, or open an existing dimensions file.'}</p>
        {/each}
      </div>
      <p>Save a project or JSON before leaving this model. Open JSON restores matching models or offers a review when geometry changes. Check critical readings against the original. At limit means a margin below 0.0005 mm, 0.0005 mm² or 0.0005° in magnitude.</p>
    {/if}
  {/if}
  <DimensionRecovery parts={doc.parts} {rows} shown={opened && !changed && editing===undefined} busy={!!job}
    restore={items=>{query=filter='';commit(items);notice='Restored local copy. Undo to return to the previous list.'}} />
</dialog>

<style>
  .find { margin-top:10px }
  .find input,.find select { padding:8px; border:1px solid var(--line); background:var(--canvas); color:inherit; border-radius:6px; font-size:13px; min-width:0 }
  .find input { flex:1 1 150px }
  .line button[aria-pressed=true] { background:var(--fg);color:var(--bg) }

  .item .include { display:flex; align-items:center; gap:8px; cursor:pointer; padding-block:6px }
  .item .include input { width:18px; height:18px; margin:0; accent-color:var(--fg) }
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
  label input,textarea { --km-input-height:calc(1lh + 22px); padding:10px; width:100%; min-width:0; font:inherit; color:inherit; border-radius:7px; background:var(--canvas); border:1px solid var(--line); cursor:text }
  .choices { display:flex; flex-wrap:wrap; gap:6px }
  .choices button { flex:1 }
  .choices [aria-pressed=true] { background:var(--fg); color:var(--bg) }
  .limits { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px }
  .list { max-height:47dvh; overflow:auto; margin-top:12px; border-block:1px solid var(--line) }
  .item { padding:12px 2px }
  .item + .item { border-top:1px solid var(--line) }
  .item p { margin:4px 0 }
  .note { white-space:pre-wrap; margin-top:8px }
  .item .line:last-child { margin-top:8px }
</style>
