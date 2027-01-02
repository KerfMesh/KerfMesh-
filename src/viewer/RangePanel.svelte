<script lang="ts">
  import Quantity from '../sdk/ui/Quantity.svelte'
  import { onDestroy, tick, untrack } from 'svelte'
  import { checkMotionRange, maxSamples, type MotionStudy, type PartPair, type Part, type XYZ,
    type MotionRange, type RangeReport, type PairScan, type ClearanceReport } from '../sdk'

  let { parts, study, pairs, names, locate, reading }: {
    parts: Part[]; study: MotionStudy; pairs: PartPair[]; names: Map<string,string>
    locate: (ends?: [XYZ, XYZ], pose?: MotionStudy) => void
    reading: (row: ClearanceReport) => string
  } = $props()

  const rotate = $derived(study.kind === 'revolute')
  const limit = $derived(rotate ? 360 : 100)
  const unit = $derived(rotate ? '°' : ' mm')
  const position = (pose: MotionStudy) => pose.kind === 'revolute' ? pose.angleRad * 180 / Math.PI : pose.distanceM * 1000
  const format = (n: number) => +n.toPrecision(7) + unit
  let start = $state<number | undefined>(0)
  let end = $state<number | undefined>(untrack(() => +position(study).toPrecision(15) || limit))
  let samples = $state<number | undefined>(7)
  let report = $state.raw<RangeReport>()
  let selected = $state.raw<PairScan>()
  let index = $state(0)
  let inspectingContact = $state(false)
  const sweep = $derived(selected?.rotation ?? selected?.sweep)
  const contact = $derived(sweep?.status === 'contact' ? sweep : undefined)
  function contactValue(hit: NonNullable<typeof contact>) {
    return 'angleRad' in hit ? hit.angleRad * 180 / Math.PI : hit.distanceM * 1000
  }
  let timeline = $state<HTMLDivElement>()
  const poses = $derived(report?.poses ?? [])
  const current = $derived(selected?.readings[index])
  const rows = $derived(report?.pairs.map(pair => ({
    pair, path:pair.rotation ?? pair.sweep, min:pair.readings[pair.minimum], crossing:pair.firstCrossing,
  })) ?? [])
  let job = $state.raw<AbortController>()
  let completed = $state(0)
  let error = $state('')
  const interval = $derived(start != null && end != null && samples != null && samples >= 2 &&
    samples <= maxSamples && Number.isInteger(samples) && Math.abs(start) <= limit && Math.abs(end) <= limit &&
    start !== end ? (end - start) / (samples - 1) : undefined)

  function clear() {
    job?.abort()
    job = undefined
    report = undefined
    selected = undefined
    inspectingContact = false
    error = ''
    locate()
  }
  $effect(() => {
    void pairs
    void study
    void parts
    untrack(clear)
  })
  onDestroy(clear)

  function show(pair: PairScan, i = pair.firstCrossing ?? pair.minimum) {
    if (!report) return
    inspectingContact = false
    selected = pair
    index = i
    locate(pair.readings[i].ends, report.poses[i])
  }

  function inspectContact() {
    if (!contact) return
    if ('angleRad' in contact && study.kind === 'revolute')
      locate(contact.ends,{...study,angleRad:contact.angleRad})
    else if ('distanceM' in contact && study.kind === 'prismatic')
      locate(contact.ends,{...study,distanceM:contact.distanceM})
    else return
    inspectingContact = true
  }

  async function run() {
    clear()
    if (interval === undefined || start == null || end == null || samples == null) return
    const range: MotionRange = rotate
      ? {kind:'revolute', startRad:start * Math.PI / 180, endRad:end * Math.PI / 180, samples}
      : {kind:'prismatic', startM:start / 1000, endM:end / 1000, samples}
    const controller = new AbortController()
    job = controller
    completed = 0
    try {
      const result = await checkMotionRange(parts,study,pairs,range,controller.signal,n => completed = n)
      if (controller.signal.aborted) return
      const first = (pair: PairScan) => range.kind === 'revolute' && pair.rotation?.status === 'contact'
        ? Math.abs(pair.rotation.angleRad - range.startRad) : Infinity
      result.pairs.sort((a,b) => first(a) - first(b) || (a.firstCrossing ?? Infinity) - (b.firstCrossing ?? Infinity)
        || a.readings[a.minimum].gapM - b.readings[b.minimum].gapM)
      report = result
      show(result.pairs[0])
      job = undefined
      await tick()
      if (report === result) timeline?.scrollIntoView({block:'start'})
    } catch (e) {
      if (!controller.signal.aborted) error = e instanceof Error ? e.message : 'Range check failed.'
    } finally {
      if (job === controller) job = undefined
    }
  }
</script>

<div class="fields" oninput={clear}>
  <label>Start<Quantity name="Range start" unit={unit.trim()} bind:value={start}>
    <input type="text" role="spinbutton" inputmode="decimal" aria-label="Range start" min={-limit} max={limit} step="any"/>
  </Quantity></label>
  <label>End<Quantity name="Range end" unit={unit.trim()} bind:value={end}>
    <input type="text" role="spinbutton" inputmode="decimal" aria-label="Range end" min={-limit} max={limit} step="any"/>
  </Quantity></label>
  <label>Samples<Quantity name="Samples" unit="" bind:value={samples}>
    <input type="text" role="spinbutton" inputmode="numeric" min="2" step="1" max={maxSamples}/>
  </Quantity></label>
</div>
{#if interval === undefined}
  <p role="alert">Enter two different positions within ±{limit}{unit} and 2–{maxSamples} whole samples.</p>
{:else}
  <p>Step {format(interval)} · Both ends included</p>
{/if}
{#if job}
  <button class="run" onclick={clear}>Cancel scan</button>
  <progress aria-label="Range progress" value={completed} max={samples}></progress>
  <p role="status">{completed ? 'Checked ' + completed + ' of ' + samples + ' positions' : 'Checking the full path…'}</p>
{:else}
  <button class="run" disabled={interval === undefined} onclick={run}>Scan range</button>
{/if}
{#if error}<p role="alert">{error}</p>{/if}

{#if report && selected && current}
  <div class="timeline" bind:this={timeline}>
    <div class="names">{names.get(current.pair[0])} ↔ {names.get(current.pair[1])}</div>
    {#if contact}
      <button class="run contact-jump" aria-pressed={inspectingContact}
        onclick={() => inspectingContact && selected ? show(selected,index) : inspectContact()}>
        {inspectingContact ? 'Return to sample ' + (index + 1) : 'Inspect first contact'}
      </button>
    {/if}
    {#if inspectingContact && contact}
      <div class="line" role="status"><b>{format(contactValue(contact))}</b><span>First mesh contact</span></div>
    {:else}
    <div class="line"><b>{format(position(poses[index]))}</b><span>{reading(current)}</span></div>
    <div class={{strip:true, dense:poses.length > 24}} aria-hidden="true">
      {#each selected.readings as sample,i}
        <i class={[sample.status,{active:i === index}]}></i>
      {/each}
    </div>
    <input type="range" aria-label="Inspect sample" min="0" max={poses.length-1} step="1" value={index}
      aria-valuetext={format(position(poses[index])) + ' · ' + reading(current)}
      oninput={e => selected && show(selected,e.currentTarget.valueAsNumber)} />
    <div class="line"><span>Sample {index + 1} of {poses.length}</span><span>× Cross · – Touch</span></div>
    {/if}
  </div>
  <div role="group" aria-label="Range results">
    {#each rows as {pair,path,min,crossing}}
      <button class={{pair:true, warn:crossing !== undefined || min.status !== 'gap' || path?.status === 'contact' || path?.status === 'uncertain'}}
        aria-pressed={pair === selected} onclick={() => show(pair)}>
        <span>{names.get(min.pair[0])} ↔ {names.get(min.pair[1])}</span>
        {#if path?.status === 'contact'}
          <strong>First contact at {format(contactValue(path))}</strong>
        {:else if path?.status === 'uncertain'}
          <strong>{rotate ? 'Rotation' : 'Slide'} contact unresolved</strong>
        {:else if path?.status === 'stationary'}
          <strong>Both parts stationary · {reading(min)}</strong>
        {:else if path?.status === 'separated'}
          <strong>No mesh contact along {rotate ? 'rotation' : 'slide'}</strong>
        {:else if crossing !== undefined}
          <strong>First crossing at {format(position(poses[crossing]))}</strong>
        {:else}
          <strong>{min.status === 'contact' ? 'Touch or overlap' : 'No crossing sampled'}</strong>
        {/if}
        {#if path && crossing !== undefined}
          <span>First sampled crossing at {format(position(poses[crossing]))}</span>
        {/if}
        <span>{path ? 'Samples · ' : ''}Min gap {min.gapM > 0 && min.gapM < 1e-6 ? '< 0.001' : (min.gapM * 1000).toFixed(3)} mm at {format(position(poses[pair.minimum]))}</span>
      </button>
    {/each}
  </div>
{/if}
{#if sweep?.status === 'uncertain'}
  <p role="alert">Try a shorter range or a single pair. The samples alone can miss contact.</p>
{/if}
<p>First contact checks the full path. Gaps and crossings use samples.
  Mesh checks can miss enclosed parts.</p>

<style>
  .fields { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; }
  label, p, .line, .pair span { font-size:12px; color:#cbd0d8; }
  input[role=spinbutton] { --km-input-height:calc(1lh + 16px); display:block; margin-top:4px; width:100%; min-width:0; padding:7px 4px;
    border-radius:6px; background:#121417; color:white; border:1px solid #555a62; font:500 14px var(--font); }
  p { margin:6px 0; line-height:1.4; }
  [role=alert], .warn strong { color:#ffd396; }
  .run, .pair { width:100%; padding:9px; background:#292c32; border-radius:8px; }
  .run { border:1px solid #747983; font-weight:600; }
  .contact-jump { margin-bottom:8px; color:#ffd396; }
  .run:disabled { opacity:.45; }
  .timeline { padding:10px 2px; font-variant-numeric:tabular-nums; }
  .names { font-size:12px; font-weight:600; overflow-wrap:anywhere; margin-bottom:4px; }
  .line { display:flex; justify-content:space-between; align-items:center; gap:4px; flex-wrap:wrap; }
  b { font-size:17px; color:white; }
  progress, input[type=range] { width:100%; accent-color:#eee; margin:0; }
  input[type=range] { height:24px; cursor:pointer; }
  .strip { display:flex; gap:1px; margin:7px 6px 0; }
  i { flex:1; min-width:0; height:16px; background:#484d53; text-align:center; font:600 12px/16px var(--font); }
  i.crossing, i.contact { background:#ffd396; color:#191919; }
  .crossing::after { content:'×'; }
  .contact::after { content:'–'; }
  .dense i::after { content:none; }
  .dense i.contact { background:linear-gradient(transparent 40%,#ffd396 40% 60%,transparent 60%); }
  i.active { outline:1px solid white; outline-offset:1px; }
  .pair { display:grid; gap:3px; text-align:left; margin-bottom:5px; border:1px solid transparent; overflow-wrap:anywhere; }
  .pair[aria-pressed=true] { border-color:white; }
  strong { font-size:14px; }
</style>
