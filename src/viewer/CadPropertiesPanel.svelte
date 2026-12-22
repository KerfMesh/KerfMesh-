<script lang="ts">
  import { onDestroy } from 'svelte'
  import { uniformMass } from '../sdk'
  import type { BRepSession, CadProperties, FaceRef, TessellatedPart } from '../sdk'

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
  const surface = $derived(value?.surface)
  const mass = $derived(density == null ? null : uniformMass(value?.solid ?? null, density))
  const invalid = $derived(density != null && !mass)
  let unit = $state<'mm' | 'in'>('mm')
  const scale = $derived(unit === 'mm' ? 1000 : 1 / 0.0254)

  function path(part: TessellatedPart) {
    return [...(part.groups ?? []), part].map(node => node.name).join(' / ')
  }

  export function show(session: BRepSession, selected: string, picks: readonly FaceRef[] = []) {
    model = session
    warning = session.previewWarning
    const parts = session.parts.map(part => ({ part, label: path(part) }))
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
    density = undefined
    index = next
    value = undefined
    error = ''
    const { part, face } = targets[next]
    try {
      const result = await model.properties(part, face, job.signal)
      if (!job.signal.aborted) value = result
    } catch (e) {
      if (!job.signal.aborted) error = e instanceof Error ? e.message : 'Properties unavailable'
    }
  }

  function close() {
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

  function formatMass(kg: number) {
    const scaled = kg < 1 ? kg * 1000 : kg
    return (scaled < 0.005 ? scaled.toExponential(3) : scaled.toLocaleString('en-US',
      { minimumFractionDigits: 2, maximumFractionDigits: 2 })) + (kg < 1 ? ' g' : ' kg')
  }

  function save() {
    if (!value || invalid) return
    const record = { ...value, ...mass, path: path(targets[index].part), previewWarning: warning,
      coordinateFrame: 'world', densityAssumption: 'uniform', scope: 'whole occurrence' }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }))
    link.download = 'KerfMesh-properties.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
</script>

<dialog bind:this={dialog} aria-labelledby="props-title" onclose={close}>
  <div class="heading">
    <div><small>STEP · B-REP</small><h2 id="props-title">CAD properties</h2></div>
    <button aria-label="Close properties" onclick={() => dialog.close()}>×</button>
  </div>
  <div class="controls">
    <select aria-label="Part or picked face" value={index} onchange={e => load(Number(e.currentTarget.value))}>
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
      {#if surface}<p>World coordinates. Dimensions describe the underlying surface, including any extension beyond the face.</p>{/if}
      {#if value.solid}
        <h3>Center of mass <span>World · {unit}</span></h3>
        <div class="axes">
          {#each value.solid.centerM as n, i}
            <div><small>{'XYZ'[i]}</small><b>{format(n)}</b></div>
          {/each}
        </div>
        <div class="mass">
          <div>
            <label for="density">Density · kg/m³</label>
            <input id="density" type="number" inputmode="decimal" step="any" min="0"
              placeholder="Optional" bind:value={density} aria-invalid={invalid} />
          </div>
          <div><span>Estimated mass</span><b>{mass ? formatMass(mass.massKg) : '—'}</b></div>
        </div>
        {#if invalid}<p role="alert">Enter a positive density or clear the field.</p>{/if}
        <p>Assumes uniform density throughout the part. Section cuts do not change these values.</p>
      {:else}
        <p>Volume and center of mass require one valid closed solid with a reliable volume result.</p>
      {/if}
      {#if value.faceAreaM2 === undefined}<p>Pick a CAD face in Measure to inspect its geometry and area.</p>{/if}
    {:else}<p>Calculating properties…</p>{/if}
  </div>
  <div class="buttons">
    <button onclick={() => dialog.close()}>Done</button>
    <button class="primary" disabled={!value || invalid} onclick={save}>Save properties JSON</button>
  </div>
</dialog>

<style>
  dialog { width: min(460px, 95vw); max-height: 94dvh; padding: clamp(14px,4vw,24px);
    border-radius: 16px; color: var(--fg); background: var(--bg); border: 1px solid var(--line); }
  dialog::backdrop { background: #0007; }
  .heading, .controls, .buttons, h3 { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .heading button { font-size: 22px; padding: 6px 12px; }
  h2 { font-size: 23px; margin: 5px 0 0; }
  h3 { font-size: 14px; margin: 18px 0 10px; }
  h3 span, p { font: 13px/1.45 Arial, sans-serif; color: var(--muted); }
  .controls { margin: 18px 0; }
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
  .mass label, .mass span { position: static; display: block; transform: none; padding: 0;
    border: 0; box-shadow: none; font: 13px Arial; color: var(--muted); }
  .mass div:last-child { text-align: right; }
  .mass b { line-height: 36px; font-size: 18px; }
  .mass input { background: var(--bg); color: var(--fg); border: 1px solid var(--line);
    padding: 8px; border-radius: 7px; width: 100%; max-width: none; font-size: 16px; margin-top: 5px; }
  .buttons { justify-content: flex-end; margin-top: 18px; }
  p[role=alert] { color: var(--fg); font-weight: bold; }
</style>
