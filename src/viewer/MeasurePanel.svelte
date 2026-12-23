<script lang="ts">
  import { cadRepairIssue, repairIssue, type SavedDimension } from '../sdk'
  import type { Metric, Reading, ViewerSnap as Snap } from '../sdk'
  import MeasureDetails from './MeasureDetails.svelte'
  import { formatArea, formatLength, type Unit } from './dimensions'
  let { repair, cutting, finish, savedCount, dimensions, previewWarning, snap, result, choose, clear, select, cad, unit = $bindable(), digits = $bindable() }: {
    repair?:SavedDimension; cutting:boolean; finish:(use:boolean)=>void
    savedCount:number; dimensions:(add:boolean)=>void
    previewWarning?: string
    cad: boolean
    unit: Unit; digits: number
    snap: Snap; result: Reading; choose: (kind: Snap) => void; clear: () => void
    select: (method: Metric) => void
  } = $props()
  const tips: Record<Snap,string> = {
    cad: 'Pick one CAD face for properties, or two for minimum distance',
    surface: 'Pick anywhere on a visible triangle',
    vertex: 'Snap to the nearest corner of a triangle',
    edge: 'Pick near a boundary segment of a flat face',
    face: 'Pick a connected flat region of the mesh',
    part: 'Pick a part in the model or in Structure',
    midpoint: 'Pick near an edge to snap to its midpoint',
    circle: 'Pick the flat face beside a circular rim',
  }
  const methods = [
    ['minimum','Minimum','Minimum distance'],
    ['toA','⊥ to A','Perpendicular from B to A'],
    ['toB','⊥ to B','Perpendicular from A to B'],
    ['common','⊥ both','Common perpendicular to both lines'],
  ] as const
  const native=$derived(repair?.provenance.source==='brep')
  const issue=$derived(repair && (native?cadRepairIssue:repairIssue)(repair,result,cutting))
  const cadAngles={planes:'Plane angle',axes:'Axis angle','axis-plane':'Axis to plane',lines:'Line angle','line-plane':'Line to plane'}
  const format = (mm: number) => formatLength(mm,unit,digits)
  let target = $derived(snap === 'cad' ? 'CAD face' : snap === 'surface' || snap === 'vertex' ? 'point' : snap)
  let prompt = $derived(native && repair?.feature && result.single?.choices.some(c=>c.kind===repair?.feature)
    ? 'Ready to review' : result.markers.length ? 'Pick second ' + target : 'Pick first ' + target)
  const references = {
    axes: ['Axis spacing', 'Axis angle'], planes: ['Plane offset', 'Plane angle'],
    'axis-plane': ['Axis to plane', 'Axis–plane angle'], centers: ['Center spacing', ''],
    'center-axis': ['Center to axis', ''], 'center-plane': ['Center to plane', ''],
  }
  const comparison = $derived(result.comparison)
  let t = $derived(result.triangle)
  let first = $derived(result.features?.[0])
  let area = $derived(result.single?.choices.find(c=>c.kind==='area'))
  let subtitle = $derived(result.reference ?? (area ? 'Area '+formatArea(area.value,unit,digits) : first?.radius ? 'Ø ' + format(first.radius*2000) + ' ' + unit :
    first?.length ? 'Length ' + format(first.length*1000) + ' ' + unit : ''))
</script>

{#if repair}
  <div class="toolrow repair">
    <div role="status">
      <b>Repair · {repair.title}</b>
      {#if native}
        <div>CAD · {repair.feature??(repair.angular?cadAngles[repair.angular.kind]:'Minimum distance')}</div>
      {:else}
      <div>{repair.pair ? 'A · '+repair.pair[0].snap+' → B · '+repair.pair[1].snap+' · '+methods.find(m=>m[0]===repair.method)?.[1]+(repair.angular?' · Angle':'') : 'Single feature · '+repair.feature}</div>
      {/if}
      {#if issue}<div>{issue}</div>{/if}
    </div>
    <button onclick={()=>finish(false)}>Back to review</button>
  </div>
{/if}
<div class="toolrow">
  <select disabled={native && snap==='cad'} aria-label="Snap to" title={tips[snap]} value={snap}
    onchange={(e) => choose(e.currentTarget.value as Snap)}>
    {#if cad}<option value="cad">CAD face</option>{/if}
    <option value="surface">Surface</option>
    <option value="vertex">Vertex</option>
    <option value="edge">Edge</option>
    <option value="midpoint">Midpoint</option>
    <option value="face">{cad ? 'Mesh face' : 'Face'}</option>
    <option value="circle">Circle</option>
    <option value="part">Part</option>
  </select>
  <div class="reading" role="status">
    <small>{snap === 'cad' ? 'B-Rep' : 'Mesh estimate'}{subtitle ? ' · ' + subtitle : ''}</small>
    <b>{result.error ?? result.unavailable ?? (result.calculating ? 'Calculating…' : result.mm !== undefined ?
      format(result.mm) + ' ' + unit : prompt)}</b>
    {#if result.angle !== undefined && result.mm !== undefined}<span> · {result.angle.toFixed(digits)}°</span>{/if}
    {#if result.extended}<strong>On extension</strong>{/if}
  </div>
  {#if repair}
    <button class="save" aria-label="Review repair" disabled={!!issue} onclick={()=>finish(true)}>Review</button>
  {:else if result.single?.choices.length || (result.witnesses && result.mm!==undefined)}
    <button class="save" aria-label="Save dimension" onclick={()=>dimensions(true)}>Save</button>
  {:else}
    <button class="save" aria-label="Saved dimensions" onclick={()=>dimensions(false)}>Saved {savedCount}</button>
  {/if}
  <button disabled={!result.markers.length} onclick={clear}>{result.calculating ? 'Cancel' : 'Clear'}</button>
</div>
<div class="targets" title={result.labels?.join(' ↔ ') ?? tips[snap]}>
  {#if result.labels?.length}
    {#each result.labels as label,i}<span>{i ? 'B' : 'A'} · {label}</span>{/each}
    {#if result.labels.length === 1 && !(native && repair?.feature)}<span>{snap === 'cad' ? 'Pick another CAD face' : 'Switch type or pick again'}</span>{/if}
  {:else}
    <span>{tips[snap]}</span>
  {/if}
</div>
{#if comparison}
  <div class="reference" role="group" aria-label="Analytic references">
    {#if comparison.spacingM !== undefined}
      <div>{references[comparison.reference][0]} <b>{format(comparison.spacingM * 1000)} {unit}</b></div>
    {/if}
    {#if comparison.angleRad !== undefined}
      <div>{references[comparison.reference][1]} <b>{(comparison.angleRad * 180 / Math.PI).toFixed(digits)}°</b></div>
    {/if}
  </div>
{/if}
{#if result.method}
  <div class="methods" role="group" aria-label="Distance method">
    {#each methods as [key,label,title]}
      {#if key !== 'common' || result.common}
        <button class={{active:result.method === key}} aria-pressed={result.method === key}
          {title} aria-label={title} onclick={() => select(key)}>{label}</button>
      {/if}
    {/each}
  </div>
{/if}
{#if t && result.mm !== undefined}
  <div class="legs" role="group" aria-label="Right triangle distances in {unit}">
    <svg width="32" height="25" viewBox="0 0 32 25" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M2 2V23" stroke-width="1.5" />
      <path d="M2 23H30" stroke-dasharray="2 2" />
      <path d="M2 2L30 23" stroke-dasharray="5 2" />
      <path d="M2 18H7V23" />
    </svg>
    <div><span>Perp.</span>{format(result.mm)}</div>
    <div><span>{t.facet ? 'Plane offset' : 'Offset ' + (t.foot ? 'B' : 'A')}</span>{format(t.offsetMM)}</div>
    <div><span>Diagonal</span>{format(t.diagonalMM)}</div>
    <span>{unit}</span>
  </div>
{/if}
{#if first && !result.error}
  <MeasureDetails {previewWarning} {result} {format} bind:unit bind:digits />
{:else if !repair && !result.markers.length && snap !== 'cad'}
  <div class="hintline">Pick an edge, face or circle to save it, or pick two features for distance</div>
{/if}

<style>
  .repair { justify-content:space-between; font-size:12px; overflow-wrap:anywhere }
  .repair button { flex:none; font-size:12px }
  .save { font-size:12px; padding-inline:7px; white-space:nowrap }
  @container (max-width:370px) {
    .toolrow select { width:72px }
    .toolrow button { padding-inline:4px; font-size:12px }
    .toolrow { gap:4px }
  }
  .reference { display: flex; gap: 4px 14px; flex-wrap: wrap; justify-content: center; padding: 8px 2px; border-block: 1px solid var(--line); font-size: 12px; color: var(--muted); }
  .reference b { color: var(--fg); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .targets, .hintline { display: flex; gap: 8px; justify-content: center; color: var(--muted); font-size: 12px; padding-bottom: 7px; }
  .targets span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .targets span + span { border-left: 1px solid var(--line); padding-left: 8px; }
  .methods { display: flex; gap: 3px; border-block: 1px solid var(--line); padding-block: 4px; }
  .methods button { flex: 1; padding: 8px 2px; font-size: 13px; white-space: nowrap; }
  .reading strong { display: block; margin: 2px 0 0; font: bold 12px Arial; }
  .reading small { font: 11px/1.25 Arial, sans-serif; }
  .hintline { text-align: center; }
  .legs { display: grid; grid-template-columns: auto repeat(3,minmax(0,1fr)) auto;
    padding: 6px; gap: 4px; align-items: center; border-bottom: 1px solid var(--line);
    font-size: 13px; font-variant-numeric: tabular-nums; text-align: center; overflow-wrap: anywhere; }
  .legs span { display: block; color: var(--muted); font-size: 11px; margin-bottom: 2px; }
  @container (max-width: 350px) {
    .legs svg { display: none; }
    .legs { grid-template-columns: repeat(3,minmax(0,1fr)) auto; }
  }
  @container (max-height: 355px) {
    .reference { display: flex; gap: 4px 14px; flex-wrap: wrap; justify-content: center; padding: 8px 2px; border-block: 1px solid var(--line); font-size: 12px; color: var(--muted); }
  .reference b { color: var(--fg); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .targets, .hintline { display: none; }
    .methods button { padding-block: 5px; }
    .legs { padding: 3px 0; font-size: 12px; }
    .reading small { display: block; font-size: 10px; }
  }
</style>
