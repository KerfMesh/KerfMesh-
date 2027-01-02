<script lang="ts">
  import Quantity from '../sdk/ui/Quantity.svelte'
  import { onDestroy } from 'svelte'
  import MaterialLibrary from './MaterialLibrary.svelte'
  import { principalInertia, partsCSV, validVector, standardGravity, type Vector3SI, assemblyMass, readMassStudy, type BRepSession, type DocumentSnapshot,
    type Material, type MassScope, type MassStudy } from '../sdk'
  import PhysicsDetails from './PhysicsDetails.svelte'
  import { downloadBlob, formatWeight, formatMass, saveReport } from './reports'

  let { saveProject, model, doc }: { saveProject: () => void; model: BRepSession; doc: DocumentSnapshot } = $props()
  let modal: HTMLDialogElement
  let request: AbortController | undefined
  let gravity = $state.raw<Vector3SI>(standardGravity)
  let revision = 0
  let draft = $state.raw(new Map<string, Material>())
  let study = $state.raw<MassStudy>()
  let scope = $state<MassScope>('all')
  let unit = $state<'mm' | 'in'>('mm')
  let progress = $state(''), error = $state('')
  let page = $state(0)
  const pageSize = 8
  const invalid = (n?: number) => n !== undefined && (!Number.isFinite(n) || n <= 0)
  const invalidEntry = $derived(!validVector(gravity) || [...draft.values()].some(m => invalid(m.densityKgM3)))
  const report = $derived(study && assemblyMass(study, draft, gravity))
  const items = $derived(report?.parts.slice(page * pageSize, (page + 1) * pageSize) ?? [])
  const scale = $derived(unit === 'mm' ? 1000 : 1 / 0.0254)

  function display(si: number, power = 1) {
    const value = si * scale ** power
    const places = unit === 'mm' ? 2 : 4
    if (value && Math.abs(value) < 0.5 * 10 ** -places) return value.toExponential(2)
    return value.toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places })
  }

  export function show() {
    const initial = model.physics.snapshot()
    draft = initial.assignments
    gravity = initial.gravityMps2
    revision = initial.revision
    modal.showModal()
    void read('all')
  }

  async function read(next: MassScope) {
    request?.abort()
    const job = request = new AbortController()
    scope = next
    study = undefined
    error = ''
    page = 0
    try {
      const data = await readMassStudy(model, next, doc.hidden, job.signal,
        (done, total) => { if (!job.signal.aborted) progress = done + ' / ' + total })
      if (!job.signal.aborted) study = data
    } catch (e) {
      if (!job.signal.aborted) error = e instanceof Error ? e.message : 'Could not calculate assembly'
    }
  }

  function edit(id: string, patch: Partial<Material>) {
    const value = { name: '', ...draft.get(id), ...patch }
    draft = new Map(draft).set(id, value)
  }

  function copy(id: string) {
    const source = draft.get(id)
    if (source) assign(source)
  }

  function assign(source:Material) {
    if (!report) return
    const next = new Map(draft)
    for (const part of report.parts) if (part.solid) next.set(part.partId, source)
    draft = next
  }

  function apply(saveAs = false) {
    try {
      model.physics.apply(revision, draft, gravity)
      modal.close()
      if (saveAs) saveProject()
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not apply changes'
    }
  }

  function close() {
    request?.abort()
    study = undefined
    draft = new Map()
  }
  onDestroy(close)

  function save() {
    if (report?.massKg == null) return
    saveReport('KerfMesh-assembly.json', { ...report, principal:principalInertia(report.inertiaKgM2), document: doc.name, visibilityRevision: doc.revision })
  }
</script>

<dialog bind:this={modal} aria-label="Assembly mass" onclose={close}>
  <div class="head">
    <div><small>STEP · B-REP</small><h2>Assembly mass</h2></div>
    <button aria-label="Close assembly mass" onclick={() => modal.close()}>×</button>
  </div>
  <div class="body">
    <div class="controls">
      <div class="scope" role="group" aria-label="Parts to include">
        <button aria-pressed={scope === 'all'} onclick={() => read('all')}>All parts</button>
        <button aria-pressed={scope === 'visible'} onclick={() => read('visible')}>Visible only</button>
      </div>
      <select aria-label="Assembly units" bind:value={unit}><option>mm</option><option>in</option></select>
    </div>
    {#if model.previewWarning}<p role="alert">{model.previewWarning}</p>{/if}
    {#if error}<p role="alert">{error}</p>
    {:else if !report}<p role="status">Reading solid properties… {progress}</p>
    {:else if !report.parts.length}<p>No visible parts. Choose All parts or show a part in Structure.</p>
    {:else}
      <div class="totals" aria-live="polite">
        <div class="metrics">
          <div>Estimated mass<b>{report.massKg == null ? '—' : formatMass(report.massKg)}</b></div>
          <div>Weight<b>{formatWeight(report.weightN)}</b></div>
        </div>
        <div class="sub">Volume
          <div><b>{report.volumeM3 == null ? '—' : display(report.volumeM3, 3) + ' ' + unit + '³'}</b></div>
        </div>
        <div class="sub">{report.weightN ? 'Center of gravity' : 'Center of mass'} <span>World · {unit}</span></div>
        <div class="coords">
          {#each ['X','Y','Z'] as axis, i}
            <div>{axis} <b>{report.centerM ? display(report.centerM[i]) : '—'}</b></div>
          {/each}
        </div>
      </div>
      <PhysicsDetails inertia={report.inertiaKgM2} force={report.gravityForceN} bind:gravity />
      {#if scope === 'all' && report.omittedParts}
        <p role="alert">The preview omitted parts. Choose Visible only for a partial study.</p>
      {:else if report.invalidSolids}
        <p role="alert">Every included part needs one verified closed solid. Hide unsupported parts and choose Visible only to study the rest.</p>
      {:else if report.missingDensities}
        <p role="status">Enter a positive density for {report.missingDensities} of {report.parts.length} parts to calculate mass.</p>
      {:else if report.massKg == null}
        <p role="alert">Values exceed the calculation range.</p>
      {/if}
      <div class="sub"><h3>Materials</h3><span>{report.parts.length} included · {doc.hidden.size} hidden in view</span></div>
      <MaterialLibrary use={assign} />
      <div class="parts">
        {#each items as part, i (part.partId)}
          <div class="part">
            <div class="sub"><b>{page * pageSize + i + 1} · {part.path}</b>
              <span>{part.massKg ? formatMass(part.massKg) : part.solid ? '—' : 'No solid'}</span>
            </div>
            {#if part.solid}
              <div class="inputs">
                <input aria-label={'Material for ' + part.path} placeholder="Material name" maxlength="60"
                  value={draft.get(part.partId)?.name ?? ''} oninput={e => edit(part.partId, { name: e.currentTarget.value })}/>
                <div class="density">
                  <Quantity name={"Density for "+part.path} unit="kg/m³" value={draft.get(part.partId)?.densityKgM3 ?? ''} edit={node=>edit(part.partId, { densityKgM3: node.value === '' ? undefined : node.valueAsNumber })}>
                    <input aria-label={'Density in kg/m³ for ' + part.path} type="text" role="spinbutton" step="any" min="0" inputmode="decimal"
                    aria-invalid={invalid(draft.get(part.partId)?.densityKgM3)}
                    placeholder="Density"/>
                  </Quantity>
                </div>
                {#if report.parts.length > 1}
                  <button disabled={!part.massKg} title="Replace material and density on all included solids"
                    aria-label={'Copy material from ' + part.path + ' to all included solids'}
                    onclick={() => copy(part.partId)}>Use for all</button>
                {/if}
              </div>
            {/if}
          </div>
        {/each}
      </div>
      {#if report.parts.length > pageSize}
        <div class="sub">
          <button disabled={!page} onclick={() => page--}>Previous</button>
          <span>{page + 1} / {Math.ceil(report.parts.length / pageSize)}</span>
          <button disabled={(page+1)*pageSize >= report.parts.length} onclick={() => page++}>Next</button>
        </div>
      {/if}
      {#if invalidEntry}<p role="alert">Check gravity and all densities, including hidden parts.</p>{/if}
      <button class="export" disabled={invalidEntry} onclick={()=>{
        if (report) downloadBlob('KerfMesh-parts.csv',new Blob(['\uFEFF',partsCSV(report)],{type:'text/csv;charset=utf-8'}))
      }}>Export parts CSV</button>
      <button class="export" disabled={report.massKg == null || invalidEntry} onclick={save}>Export mass JSON</button>
      <p>Apply keeps entries for this model. Each part has uniform density. Overlaps count separately. Section cuts have no effect.</p>
    {/if}
  </div>
  <div class="buttons">
    <button onclick={() => modal.close()}>Cancel</button>
    <button disabled={!report || invalidEntry || !!error} onclick={() => apply(true)}>Apply &amp; save as</button>
    <button class="primary" disabled={!report?.parts.length || invalidEntry}
      onclick={() => apply()}>Apply</button>
  </div>
</dialog>

<style>
  dialog { width: min(550px,96vw); max-height: 94dvh; background: var(--bg); color: var(--fg);
    padding: 0; border: 1px solid var(--line); border-radius: 18px; box-shadow: 0 20px 70px #0004; }
  dialog[open] { display: flex; flex-direction: column; }
  dialog::backdrop { background: #0007; }
  .head, .sub, .controls, .buttons, .scope, .inputs, .density { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .head { padding: 18px 20px 12px; }
  .head button { font-size: 22px; }
  h2 { margin: 3px 0; font-size: 23px; letter-spacing: -.7px; }
  h3 { margin: 0; font-size: 15px; }
  .body { overflow-y: auto; overscroll-behavior: contain; padding: 0 20px 6px; }
  .controls { margin-bottom: 12px; }
  .scope { background: var(--canvas); border-radius: 10px; padding: 3px; gap: 2px; }
  .scope button { background: transparent; padding: 8px 12px; }
  .scope button[aria-pressed=true] { background: var(--bg); box-shadow: 0 1px 4px #0002; font-weight: 650; }
  select, .inputs > input, .density, .inputs button { border-radius: 8px; border: 1px solid var(--line); }
  .totals { background: linear-gradient(125deg,#191b1f,#30333a); color: #c9cdd4;
    border-radius: 13px; padding: 16px; font-size: 12px; margin-bottom: 14px; font-variant-numeric: tabular-nums; }
  .metrics, .coords { display: grid; grid-template-columns: 1fr 1.3fr; gap: 8px; }
  .metrics { padding-bottom: 14px; border-bottom: 1px solid #ffffff30; margin-bottom: 12px; }
  .totals b { color: white; }
  .metrics b { display: block; font-size: clamp(15px,4.3vw,21px); margin-top: 3px; letter-spacing: -.4px; }
  .coords { margin-top: 8px; grid-template-columns: repeat(3,1fr); }
  .coords div { padding: 7px; background: #ffffff0e; border-radius: 6px; }
  .coords b { margin-left: 3px; font-size: 14px; }
  b { overflow-wrap: anywhere; min-width: 0; }
  p, .sub span { font-size: 12px; line-height: 1.5; color: var(--muted); }
  .totals .sub { margin-top: 9px; }
  .totals span { color: inherit; }
  .part { padding: 12px 0; border-bottom: 1px solid var(--line); font-size: 13px; }
  .part span { white-space: nowrap; }
  .part .sub span { font-variant-numeric: tabular-nums; color: var(--fg); font-weight: 600; }
  .inputs { margin-top: 8px; }
  input { --km-input-height:calc(1lh + 18px); min-width: 0; width: 100%; border: 0; padding: 9px 7px; background: transparent; color: inherit; font-size: 14px; cursor: text; }
  .density, .inputs > input { flex: 1; min-width: 0; }
  .density { gap: 0; }
  .density:has([aria-invalid=true]) { outline: 2px dashed var(--fg); }
  .density :global(.km-value){width:100%}
  .inputs button { font-size: 12px; padding: 10px 8px; }
  .export { font-size: 12px; color: var(--muted); padding-inline: 0; }
  .buttons { padding: 12px 18px; border-top: 1px solid var(--line); }
  .buttons button:first-child { margin-right: auto; }
  @media(max-width: 480px) {
    .body { padding-inline: 12px; }
    .head, .buttons { padding: 10px; }
    .totals { padding: 12px; }
    .inputs { display: grid; grid-template-columns: 1fr 1fr; }
    .inputs button { grid-column: 1 / -1; padding: 7px; }
    input { font-size: 16px; }
    .buttons button { padding-inline: 8px; font-size: 12px; }
  }
</style>
