<script lang="ts">
  import type { Reading, Snap } from '../sdk'
  let { snap, result, choose, clear }: {
    snap: Snap; result: Reading; choose: (kind: Snap) => void; clear: () => void
  } = $props()
  const tips: Record<Snap,string> = {
    surface: 'Pick anywhere on a visible triangle',
    vertex: 'Snap to the nearest corner of a triangle',
    edge: 'Pick near a boundary segment of a flat face',
    face: 'Pick a connected flat region of the mesh',
    part: 'Pick a part in the model or in Structure',
  }
  let target = $derived(snap === 'surface' || snap === 'vertex' ? 'point' : snap)
  let prompt = $derived(result.markers.length ? 'Pick second ' + target : 'Pick first ' + target)
</script>

<div class="toolrow">
  <select aria-label="Snap to" title={tips[snap]} value={snap}
    onchange={(e) => choose(e.currentTarget.value as Snap)}>
    <option value="surface">Surface</option>
    <option value="vertex">Vertex</option>
    <option value="edge">Edge</option>
    <option value="face">Face</option>
    <option value="part">Part</option>
  </select>
  <div class="reading" role="status">
    <small>{result.mm === undefined ? 'Mesh distance' : 'Minimum distance'}</small>
    <b>{result.error ?? (result.calculating ? 'Calculating…' : result.mm !== undefined ?
      result.mm.toFixed(2) + ' mm' : prompt)}</b>
    {#if result.angle !== undefined}<span> · {result.angle.toFixed(2)}°</span>{/if}
  </div>
  <button disabled={!result.markers.length} onclick={clear}>{result.calculating ? 'Cancel' : 'Clear'}</button>
</div>
<div class="targets" title={result.labels?.join(' ↔ ') ?? tips[snap]}>
  {#if result.labels?.length}
    {#each result.labels as label}<span>{label}</span>{/each}
    {#if result.labels.length === 1}<span>Switch type or pick again</span>{/if}
  {:else}
    <span>{tips[snap]}</span>
  {/if}
</div>
<style>
  .targets { display: flex; gap: 8px; justify-content: center; color: var(--muted); font-size: 12px; padding-bottom: 7px; }
  .targets span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .targets span + span { border-left: 1px solid var(--line); padding-left: 8px; }
  @container (max-height: 355px) { .targets { display: none; } }
</style>
