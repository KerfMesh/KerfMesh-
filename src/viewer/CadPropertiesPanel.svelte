<script lang="ts">
  import Quantity from '../sdk/ui/Quantity.svelte'
  import { onDestroy } from 'svelte'
  import MaterialLibrary from './MaterialLibrary.svelte'
  import { principalInertia, validPlacement, momentAboutAxis, bodyProperties, standardGravity, validVector, type Vector3SI, type PhysicalModel } from '../sdk'
  import type { JointFrame, BRepSession, CadProperties, FaceRef, TessellatedPart } from '../sdk'

  import PhysicsDetails from './PhysicsDetails.svelte'
  import { formatWeight, formatMass, saveReport } from './reports'
  let { saveProject, assembly, motion }: { motion: (frame: JointFrame) => void; saveProject: () => void; assembly: () => void } = $props()

  type Target = { part: TessellatedPart; face?: FaceRef; label: string }
  let dialog: HTMLDialogElement
  let model: BRepSession | undefined
  let request: AbortController | undefined
  let targets = $state.raw<Target[]>([])
  let index = $state(0)
  let value = $state.raw<CadProperties>()
  let warning = $state<string>()
  let error = $state('')
  let density = $state<number | undefined>()
  const frame=$derived.by(()=>{
    const placement=targets[index]?.part.placement
    return validPlacement(placement)?placement:undefined
  })
  const surface = $derived(value?.surface)
  let material = $state('')
  let gravity = $state.raw<Vector3SI>(standardGravity)
  let initial = $state.raw<ReturnType<PhysicalModel['snapshot']>>()
  const current = $derived(initial?.assignments.get(targets[index]?.part.id))
  const dirty = $derived(!!value?.solid && (material !== (current?.name ?? '') ||
    density !== current?.densityKgM3 || gravity.some((n,i) => n !== initial?.gravityMps2[i])))
  const mass = $derived(bodyProperties(value?.solid ?? null, { name: material, densityKgM3: density }, gravity))
  const axisMomentKgM2 = $derived.by(() => {
    if (surface?.kind !== 'cylinder' || !mass.inertiaKgM2 || !value?.solid || !mass.massKg) return null
    try {
      return momentAboutAxis({ centerM: value.solid.centerM, massKg: mass.massKg, inertiaKgM2: mass.inertiaKgM2 },
        surface.originM, surface.direction)
    } catch { return null }
  })
  const invalid = $derived((density != null && !mass.massKg) || !validVector(gravity))
  let unit = $state<'mm' | 'in'>('mm')
  const scale = $derived(unit === 'mm' ? 1000 : 1 / 0.0254)

  function path(part: TessellatedPart) {
    return [...(part.groups ?? []), part].map(node => node.name).join(' / ')
  }

  export function show(session: BRepSession, selected: string, picks: readonly FaceRef[] = []) {
    model = session
    warning = session.previewWarning
    const parts = session.parts.map((part, i) => ({ part, label: (i + 1) + ' · ' + path(part) }))
    const faces = picks.flatMap((face, i) => {
      const match = parts.find(entry => entry.part.id === face.partId)
      return match ? [{ ...match, face, label: (i ? 'B' : 'A') + ' · ' + match.label + ' · ' + face.faceId }] : []
    })
    targets = [...faces, ...parts]
    const preferred = targets.findIndex(target => target.part.id === selected)
    void load(preferred >= 0 ? preferred : Math.max(0, faces.length - 1))
    dialog.showModal()
  }

  async function load(next: number) {
    if (!model || !targets[next]) return
    request?.abort()
    const job = request = new AbortController()
    index = next
    value = undefined
    error = ''
    const { part, face } = targets[next]
    initial = model.physics.snapshot()
    const saved = initial.assignments.get(part.id)
    density = saved?.densityKgM3
    material = saved?.name ?? ''
    gravity = initial.gravityMps2
    try {
      const result = await model.properties(part, face, job.signal)
      if (!job.signal.aborted) value = result
    } catch (e) {
      if (!job.signal.aborted) error = e instanceof Error ? e.message : 'Properties unavailable'
    }
  }

  function apply() {
    if (!model || !initial || !value?.solid || invalid) return
    const edit = { name: material, densityKgM3: density }
    try {
      model.physics.apply(initial.revision, new Map([[value.partId, edit]]), gravity)
      initial = model.physics.snapshot()
      material = material.trim()
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not apply changes'
    }
  }

  function close() {
    initial = undefined
    request?.abort()
    targets = []
    value = undefined
    model = undefined
  }
  onDestroy(close)

  function format(n: number, power = 1) {
    const v = n * scale ** power
    const digits = unit === 'mm' ? 2 : 4
    if (v > 0 && v < 0.5 * 10 ** -digits && power > 1) return v.toExponential(3)
    return (Math.abs(v) < 0.5 * 10 ** -digits ? 0 : v).toLocaleString('en-US',
      { minimumFractionDigits: digits, maximumFractionDigits: digits })
  }

  function save() {
    if (!value || invalid) return
    const record = { ...value, ...mass, principal:principalInertia(mass.inertiaKgM2), placement:frame, axisMomentKgM2, path: path(targets[index].part), previewWarning: warning,
      coordinateFrame: 'world', densityAssumption: 'uniform', scope: 'whole occurrence' }
    saveReport('KerfMesh-properties.json', record)
  }
</script>

<dialog bind:this={dialog} aria-labelledby="props-title" onclose={close}>
  <div class="heading">
    <div><small>STEP · B-REP</small><h2 id="props-title">CAD properties</h2></div>
    <button aria-label="Close properties" onclick={() => dialog.close()}>×</button>
  </div>
  <div class="scroll">
  <button class="assembly" disabled={dirty} onclick={() => { dialog.close(); assembly() }}>
    Assembly mass <span>Assign materials →</span>
  </button>
  <div class="controls">
    <select disabled={dirty} aria-label="Part or picked face" value={index} onchange={e => load(Number(e.currentTarget.value))}>
      {#each targets as target, i}<option value={i}>{target.label}</option>{/each}
    </select>
    <select aria-label="Property units" bind:value={unit}>
      <option>mm</option><option>in</option>
    </select>
  </div>
  {#if warning}<p role="alert">{warning}</p>{/if}
  <div aria-live="polite">
    {#if error}<p role="alert">{error}</p>
    {:else if value}
      {#if frame}
        <details class="placement">
          <summary>Component placement · world axes</summary>
          <dl>
            <dt>Origin · {unit}</dt><dd>{frame.originM.map(n=>format(n)).join(', ')}</dd>
            {#each frame.axes as axis,i}
              <dt>Local {'XYZ'[i]} axis</dt><dd>{axis.map(n=>+n.toFixed(6)).join(', ')}</dd>
            {/each}
          </dl>
        </details>
      {/if}
      <dl>
        {#if surface}
          <dt>Face geometry</dt><dd>{surface.kind === 'plane' ? 'Plane' : surface.kind === 'sphere' ? 'Sphere' : 'Cylinder'}</dd>
          {#if surface.kind !== 'plane'}
            <dt>Diameter</dt><dd>{format(2 * surface.radiusM)} {unit}</dd>
            <dt>Radius</dt><dd>{format(surface.radiusM)} {unit}</dd>
          {/if}
          {#if surface.kind === 'sphere'}
            <dt>Center · XYZ</dt><dd>{surface.centerM.map(n => format(n)).join(', ')} {unit}</dd>
          {:else}
            <dt>{surface.kind === 'plane' ? 'Normal' : 'Axis'} · XYZ</dt>
            <dd>{surface.direction.map(n => +n.toFixed(5)).join(', ')}</dd>
          {/if}
        {/if}
        {#if value.faceAreaM2 !== undefined}
          <dt>Picked face area</dt><dd>{format(value.faceAreaM2, 2)} {unit}²</dd>
        {/if}
        <dt>Part surface area</dt><dd>{format(value.surfaceAreaM2, 2)} {unit}²</dd>
        <dt>Part volume</dt><dd>{value.solid ? format(value.solid.volumeM3, 3) + ' ' + unit + '³' : 'Unavailable'}</dd>
      </dl>
      {#if surface?.kind === 'cylinder'}
        <button class="assembly" disabled={dirty} onclick={() => {
          if (value && surface?.kind === 'cylinder') {
            dialog.close()
            motion({ partId: value.partId, originM: surface.originM, direction: surface.direction, reference: 'Cylinder' })
          }
        }}>Use cylinder as joint axis <span>Motion →</span></button>
      {/if}
      {#if surface}<p>World coordinates. Dimensions describe the underlying surface, including any extension beyond the face.</p>{/if}
      {#if value.solid}
        <div class="totals">
          <div>Estimated mass<b>{mass.massKg ? formatMass(mass.massKg) : '—'}</b></div>
          <div>Weight<b>{formatWeight(mass.weightN)}</b></div>
        </div>
        <h3>Center of mass <span>World · {unit}</span></h3>
        <div class="axes">
          {#each value.solid.centerM as n, i}
            <div><small>{'XYZ'[i]}</small><b>{format(n)}</b></div>
          {/each}
        </div>
        <div class="mass">
          <div>
            <label for="material">Material</label>
            <input id="material" placeholder="Material name" maxlength="60" bind:value={material} />
          </div>
          <div>
            <label for="density">Density · kg/m³</label>
            <Quantity name="Density" unit="kg/m³" bind:value={density}>
              <input id="density" type="text" role="spinbutton" inputmode="decimal" step="any" min="0"
              placeholder="Optional"  aria-invalid={density != null && !mass.massKg}/>
            </Quantity>
          </div>
        </div>
        {#if density != null && !mass.massKg}<p role="alert">Enter a positive density or clear the field.</p>{/if}
        <MaterialLibrary input={{name:material,densityKgM3:density}} use={m=>{material=m.name;density=m.densityKgM3}} />
        <PhysicsDetails {axisMomentKgM2} inertia={mass.inertiaKgM2} force={mass.gravityForceN} bind:gravity />
        <p>{dirty ? 'Apply changes before switching parts. Closing discards edits.' : 'Uniform density for this occurrence. Section cuts have no effect.'}</p>
      {:else}
        <p>Volume and center of mass require one valid closed solid with a reliable volume result.</p>
      {/if}
      <button class="export" disabled={invalid} onclick={save}>Export properties JSON</button>
      {#if value.faceAreaM2 === undefined}<p>Pick a CAD face in Measure to inspect its geometry and area.</p>{/if}
    {:else}<p>Calculating properties…</p>{/if}
  </div>
  </div>
  <div class="buttons">
    <button onclick={() => dialog.close()}>{dirty ? 'Discard' : 'Done'}</button>
    <button disabled={!value || invalid} onclick={() => {
      if (dirty) apply()
      if (!error) { dialog.close(); saveProject() }
    }}>{dirty ? 'Apply & save as' : 'Save project as'}</button>
    {#if value?.solid}<button class="primary" disabled={!dirty || invalid} onclick={apply}>Apply</button>{/if}
  </div>
</dialog>

<style>
  .placement { font-size:13px; margin-top:12px }
  .placement summary { cursor:pointer; font-weight:600 }
  dialog { width: min(460px, 95vw); max-height: 94dvh; padding: clamp(14px,4vw,24px);
    border-radius: 16px; color: var(--fg); background: var(--bg); border: 1px solid var(--line); }
  dialog[open] { display: flex; flex-direction: column; }
  .scroll { overflow-y: auto; overscroll-behavior: contain; margin-inline: -3px; padding-inline: 3px; }
  .heading { padding-bottom: 8px; }
  dialog::backdrop { background: #0007; }
  .heading, .controls, .buttons, h3 { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .heading button { font-size: 22px; padding: 6px 12px; }
  h2 { font-size: 23px; margin: 5px 0 0; }
  h3 { font-size: 14px; margin: 18px 0 10px; }
  h3 span, p { font: 13px/1.45 Arial, sans-serif; color: var(--muted); }
  .assembly { background: var(--canvas); width: 100%; justify-content: space-between; margin-top: 4px; font-weight: 650; }
  .assembly span { font-size: 12px; color: var(--muted); font-weight: 400; }
  .controls { margin: 12px 0; }
  select { min-width: 0; border: 1px solid var(--line); height: 41px; }
  select:first-child { flex: 1; width: 100%; }
  select:last-child { width: 70px; }
  dl { display: grid; grid-template-columns: auto 1fr; align-items: baseline; border-top: 1px solid var(--line); }
  dt, dd { margin: 0; padding: 12px 0; border-bottom: 1px solid var(--line); }
  dd { text-align: right; font-weight: 600; overflow-wrap: anywhere; padding-left: 8px; }
  .axes { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 5px; }
  .axes div { padding: 10px; border-radius: 8px; background: var(--canvas); }
  b { display: block; margin-top: 4px; overflow-wrap: anywhere; }
  dd, b { font-variant-numeric: tabular-nums; }
  .mass { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 16px; }
  .mass > div { min-width: 0; }
  .mass label { position: static; display: block; transform: none; padding: 0;
    border: 0; box-shadow: none; font: 13px Arial; color: var(--muted); }
  .totals { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 14px;
    border-radius: 12px; background: linear-gradient(125deg,#191b1f,#30333a); color: #c9cdd4; font-size: 12px; }
  .totals b { color: white; font-size: 20px; letter-spacing: -.4px; }
  .export { font-size: 12px; color: var(--muted); padding-inline: 0; }
  .buttons { flex-wrap: wrap; gap: 4px; }
  .buttons button:first-child { margin-right: auto; }
  @media(max-width: 460px) {
    .buttons button { font-size: 12px; padding-inline: 7px; }
  }
  .mass input { --km-input-height:calc(1lh + 18px); background: var(--bg); color: var(--fg); border: 1px solid var(--line);
    padding: 8px; border-radius: 7px; width: 100%; max-width: none; font-size: 16px; margin-top: 5px; }
  .buttons { justify-content: flex-end; border-top: 1px solid var(--line); padding-top: 10px; }
  p[role=alert] { color: var(--fg); font-weight: bold; }
</style>
