<script lang="ts">
  import RangePanel from './RangePanel.svelte'
  import { untrack } from 'svelte'
  import { checkClearance, driveLinks, type ClearanceReport, type MotionStudy, type Part, type PartPair, type XYZ } from '../sdk'

  let { parts, study, back, locate }: {
    parts: Part[]; study: MotionStudy; back: () => void; locate: (ends?: [XYZ, XYZ], pose?: MotionStudy) => void
  } = $props()
  const links = $derived(driveLinks(study))
  const position = $derived(study.kind === 'revolute'
    ? +(study.angleRad * 180 / Math.PI).toFixed(4) + '°' : +(study.distanceM * 1000).toFixed(4) + ' mm')
  const names = $derived(new Map(parts.map((p,i) => [p.id, (i+1) + ' · ' + p.name])))
  let range = $state(false)
  let linked = $state(untrack(() => links.length > 0))
  let a = $state(untrack(() => study.frame.partId))
  let b = $state(untrack(() => links[0]?.partId ?? parts.find(p => p.id !== a)!.id))
  let selected = $state.raw<ClearanceReport>()
  let results = $state.raw<ClearanceReport[]>([])
  let error = $state('')
  let retry = $state(0)
  const pairs = $derived<PartPair[]>(linked ? links.map(edge => [edge.from,edge.partId]) : [[a,b]])

  function select(report?: ClearanceReport) {
    selected = report
    locate(report?.ends)
  }
  $effect(() => {
    void retry
    const job = new AbortController()
    results = []
    error = ''
    select()
    if (range) return
    checkClearance(parts, study, pairs, job.signal).then(rows => {
      if (job.signal.aborted) return
      results = rows.sort((l,r) => Number(r.status === 'crossing') - Number(l.status === 'crossing') || l.gapM - r.gapM)
      select(results[0])
    }).catch(reason => {
      if (!job.signal.aborted) error = reason instanceof Error ? reason.message : 'Clearance unavailable'
    })
    return () => job.abort()
  })
  function reading(row: ClearanceReport) {
    if (row.status === 'crossing') return 'Surfaces cross'
    if (row.status === 'contact') return 'Touch or overlap'
    return row.gapM < 1e-6 ? 'Gap < 0.001 mm' : 'Gap ' + (row.gapM * 1000).toFixed(3) + ' mm'
  }
</script>

<div class="title">
  <h2>Clearance</h2><span>{range ? 'Mesh estimate' : position}</span>
</div>
<div class="scan">
  <div class="options">
    <button aria-pressed={!range} onclick={() => range = false}>Current pose</button>
    <button aria-pressed={range} onclick={() => range = true}>Motion range</button>
  </div>
  {#if !range}<div class="legend">Mesh estimate · Current pose</div>{/if}
  {#if links.length}
    <div class="options">
      <button aria-pressed={linked} onclick={() => linked = true}>Linked pairs</button>
      <button aria-pressed={!linked} onclick={() => linked = false}>Pick pair</button>
    </div>
  {/if}
  {#if !linked}
    <div class="options">
      <select aria-label="First clearance part" bind:value={a}>
        {#each parts as part}<option value={part.id} disabled={part.id === b}>{names.get(part.id)}</option>{/each}
      </select>
      <select aria-label="Second clearance part" bind:value={b}>
        {#each parts as part}<option value={part.id} disabled={part.id === a}>{names.get(part.id)}</option>{/each}
      </select>
    </div>
  {/if}
  {#if range}
    <RangePanel {parts} {study} {pairs} {names} {locate} {reading} />
  {:else if error}
    <p role="alert">{error}</p>
    <button onclick={() => retry++}>Retry</button>
  {:else if !results.length}
    <p role="status">Checking surfaces…</p>
  {:else}
    <div role="group" aria-label="Clearance results">
      {#each results as row}
        <button class={{result:true, warning:row.status !== 'gap'}} aria-pressed={selected === row} onclick={() => select(row)}>
          <strong>{reading(row)}</strong>
          <span>{names.get(row.pair[0])} ↔ {names.get(row.pair[1])}</span>
        </button>
      {/each}
    </div>
    <p>Select a pair to mark the measured points. A crossing indicates possible interference.
      A gap measures surface separation only. It can miss enclosed parts and collisions between poses.</p>
  {/if}
</div>
<button class="return" onclick={back}>{range || results.length || error ? 'Back to motion' : 'Cancel check'}</button>

<style>
  .title, .options { display: flex; gap: 6px; align-items: center; justify-content: space-between; }
  .title { margin: 3px 0 7px; }
  .title span { font-variant-numeric: tabular-nums; font-weight: 600; }
  h2 { font-size: 18px; letter-spacing: -.5px; margin: 0; }
  .scan { overflow-y: auto; flex: 1; overscroll-behavior: contain; padding: 2px; }
  .legend { font: 600 10px var(--font); text-transform: uppercase; letter-spacing: 1px; color: #c7cbd3; }
  .options { margin: 7px 0; }
  .options > * { flex: 1; min-width: 0; background: #292c32; color: white; border-radius: 7px; padding: 8px 4px; font-size: 12px; }
  .options [aria-pressed=true] { background: #f1f2f4; color: #111; }
  select { border: 1px solid #62666e; }
  .result { display: grid; width: 100%; text-align: left; padding: 9px; gap: 4px; margin-bottom: 6px;
    background: #292c32; border: 1px solid transparent; border-radius: 8px; }
  .result[aria-pressed=true] { border-color: #e5e7e9; }
  .result span { font-size: 12px; color: #cbd0d8; white-space: normal; overflow-wrap: anywhere; }
  strong { font: 600 15px var(--font); font-variant-numeric: tabular-nums; }
  .warning strong { color: #ffd396; }
  .warning { background: repeating-linear-gradient(135deg,#34302d 0 5px,#302b29 5px 10px); }
  p { font-size: 12px; line-height: 1.5; color: #c2c7cf; }
  .return { margin-top: 6px; background: white; color: #111; padding: 9px; font-weight: 600; }
  .return:hover:enabled { background: #d2d5db; }
  @media(max-width: 760px) { .result { padding: 6px 9px; gap: 2px; } }
</style>
