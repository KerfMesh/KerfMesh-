<script lang="ts">
  import type { Metric, Reading, Snap } from '../sdk'
  import MeasureDetails from './MeasureDetails.svelte'
  let { snap, result, choose, clear, select }: {
    snap: Snap; result: Reading; choose: (kind: Snap) => void; clear: () => void
    select: (method: Metric) => void
  } = $props()
  const tips: Record<Snap,string> = {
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
  let unit = $state<'mm' | 'in'>('mm')
  let digits = $state(2)
  function format(mm: number) {
    return Number((mm / (unit === 'mm' ? 1 : 25.4)).toFixed(digits)).toFixed(digits)
  }
  let target = $derived(snap === 'surface' || snap === 'vertex' ? 'point' : snap)
  let prompt = $derived(result.markers.length ? 'Pick second ' + target : 'Pick first ' + target)
  let first = $derived(result.features?.[0])
  let subtitle = $derived(result.reference ?? (first?.radius ? 'Ø ' + format(first.radius*2000) + ' ' + unit :
    first?.length ? 'Length ' + format(first.length*1000) + ' ' + unit : 'Mesh distance'))
</script>

<div class="toolrow">
  <select aria-label="Snap to" title={tips[snap]} value={snap}
    onchange={(e) => choose(e.currentTarget.value as Snap)}>
    <option value="surface">Surface</option>
    <option value="vertex">Vertex</option>
    <option value="edge">Edge</option>
    <option value="midpoint">Midpoint</option>
    <option value="face">Face</option>
    <option value="circle">Circle</option>
    <option value="part">Part</option>
  </select>
  <div class="reading" role="status">
    <small>{subtitle}</small>
    <b>{result.error ?? result.unavailable ?? (result.calculating ? 'Calculating…' : result.mm !== undefined ?
      format(result.mm) + ' ' + unit : prompt)}</b>
    {#if result.angle !== undefined && result.mm !== undefined}<span> · {result.angle.toFixed(digits)}°</span>{/if}
    {#if result.extended}<strong>On extension</strong>{/if}
  </div>
  <button disabled={!result.markers.length} onclick={clear}>{result.calculating ? 'Cancel' : 'Clear'}</button>
</div>
<div class="targets" title={result.labels?.join(' ↔ ') ?? tips[snap]}>
  {#if result.labels?.length}
    {#each result.labels as label,i}<span>{i ? 'B' : 'A'} · {label}</span>{/each}
    {#if result.labels.length === 1}<span>Switch type or pick again</span>{/if}
  {:else}
    <span>{tips[snap]}</span>
  {/if}
</div>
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
{#if first && !result.error}
  <MeasureDetails {result} {format} bind:unit bind:digits />
{:else if !result.markers.length}
  <div class="hintline">Pick A and B for minimum or perpendicular distance</div>
{/if}

<style>
  .targets, .hintline { display: flex; gap: 8px; justify-content: center; color: var(--muted); font-size: 12px; padding-bottom: 7px; }
  .targets span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .targets span + span { border-left: 1px solid var(--line); padding-left: 8px; }
  .methods { display: flex; gap: 3px; border-block: 1px solid var(--line); padding-block: 4px; }
  .methods button { flex: 1; padding: 8px 2px; font-size: 13px; white-space: nowrap; }
  .reading strong { display: block; margin: 2px 0 0; font: bold 12px Arial; }
  .hintline { text-align: center; }
  @container (max-height: 355px) {
    .targets, .hintline { display: none; }
    .methods button { padding-block: 5px; }
    .reading small { display: block; font-size: 10px; }
  }
</style>
