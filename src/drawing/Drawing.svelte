<script lang="ts">
  import ThemeButton from '../workspace/ThemeButton.svelte'
  import AppBar from '../workspace/AppBar.svelte'
  import type { Navigation } from '../workspace/navigation'
  import { format, pick, plate, spacing, type Hole } from './plate'
  import { home, zoom, type Point } from './view'
  import Plate from './Plate.svelte'

  let { navigation }: { navigation: Navigation } = $props()
  let holes = $state<Hole[]>([])
  let unit = $state<'mm' | 'in'>('mm')
  let dimensions = $state(true)
  let view = $state(home)
  let drag: (Point & { id: number }) | undefined
  let reading = $derived(holes.length === 2 ? spacing(holes[0], holes[1]) : undefined)
  const length = (value: number) => format(value, unit)
  const choose = (hole: Hole) => { holes = pick(holes, hole) }

  function begin(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (!event.isPrimary || event.button !== 0 || view.scale === 1) return
    if (event.target instanceof Element && event.target.closest('button')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag = { id: event.pointerId, x: event.clientX - view.x, y: event.clientY - view.y }
  }
  function move(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return
    view = { ...view, x: event.clientX - drag.x, y: event.clientY - drag.y }
  }
  function wheel(event: WheelEvent & { currentTarget: HTMLElement }) {
    if (event.ctrlKey || !event.deltaY) return
    const box = event.currentTarget.getBoundingClientRect()
    view = zoom(view, event.deltaY < 0 ? 1.2 : 1 / 1.2, {
      x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2,
    })
  }
</script>

<svelte:window onkeydown={(event) => {
  if (navigation.active && event.key === 'Escape') holes = []
}} />
<main class={["drawing", { dark: navigation.theme.dark }]}>
  <header>
    <AppBar {navigation} />
    <div class="spacer"></div>
    <ThemeButton {navigation} />
    <button class="dims" aria-pressed={dimensions} onclick={() => dimensions = !dimensions}>
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <path d="M2 3v14M18 3v14M3 10h14M7 6l-4 4 4 4m6-8 4 4-4 4"/>
      </svg>Dimensions
    </button>
    <select aria-label="Drawing units" bind:value={unit}>
      <option>mm</option><option>in</option>
    </select>
  </header>
  <div class="work">
    <div class={["sheet", { zoomed: view.scale > 1 }]} role="region" aria-label="Plate drawing"
      onpointerdown={begin} onpointermove={move} onlostpointercapture={() => drag = undefined}
      onwheel={wheel}>
      <div class="paper" style:transform={'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.scale + ')'}>
        <Plate {holes} {dimensions} {unit} {choose} />
      </div>
    </div>
    <div class="inspectors">
      <small>DRAWING &nbsp;/&nbsp; 01</small>
      <h2>Mounting plate</h2>
      <div class="caption">Select two hole centres</div>
      <div class="holes">
        {#each plate.holes as hole}
          <button aria-pressed={holes.some(h => h.id === hole.id)} aria-label={'Hole ' + hole.id}
            onclick={() => choose(hole)}>{hole.id}<span>Ø {length(hole.diameter)}</span></button>
        {/each}
      </div>
      <div class="reading2d" aria-live="polite">
        {#if reading}
          <small>{holes[0].id} → {holes[1].id} · CENTRE DISTANCE</small>
          <b>{length(reading.distance)} {unit}</b>
          <div>ΔX {length(reading.dx)} &nbsp; ΔY {length(reading.dy)} {unit}</div>
        {:else if holes.length}
          <small>HOLE {holes[0].id} · DIAMETER</small>
          <b>Ø {length(holes[0].diameter)} {unit}</b>
          <div>X {length(holes[0].x)} &nbsp; Y {length(holes[0].y)} {unit}</div>
        {:else}
          <small>PLATE SIZE · {unit.toUpperCase()}</small>
          <b>{length(plate.width)} × {length(plate.height)}</b>
          <div>Corner R {length(plate.radius)} {unit}</div>
        {/if}
      </div>
      <button class="clear" disabled={!holes.length} onclick={() => holes = []}>Clear selection</button>
    </div>
    <div class="zoom" role="group" aria-label="Drawing view">
      <button aria-label="Zoom out" disabled={view.scale <= 1} onclick={() => view = zoom(view, 0.8)}>−</button>
      <button aria-label="Fit drawing" onclick={() => view = home}>Fit</button>
      <button aria-label="Zoom in" disabled={view.scale >= 6} onclick={() => view = zoom(view, 1.25)}>+</button>
    </div>
  </div>
  <footer>Sample · Front view <span>{unit}</span><div class="spacer"></div>
    <span class="hint">Zoom in to pan &nbsp; · &nbsp; Escape clears selection</span>
    {Math.round(view.scale * 100)}%
  </footer>
</main>

<style>
  .work { flex: 1; min-height: 0; display: grid; grid-template-columns: 280px 1fr; grid-template-rows: 1fr; }
  .sheet, .zoom { grid-area: 1 / 2; }
  .sheet {
    container-type: size;
    overflow: hidden;
    display: grid;
    place-items: center;
    touch-action: none;
    background: radial-gradient(var(--dot) 0.8px, transparent 1px) center / 18px 18px var(--canvas);
  }
  .sheet.zoomed { cursor: grab; }
  .sheet.zoomed:active { cursor: grabbing; }
  .paper { width: min(100cqw, 150cqh); aspect-ratio: 1.5; position: relative; user-select: none; }
  .zoom {
    place-self: end center; display: flex; padding: 3px; margin: 12px;
    z-index: 1; background: var(--bg); border: 1px solid var(--line); border-radius: 10px;
    box-shadow: 0 3px 15px #0001;
  }
  .zoom button { width: 42px; font-weight: 600; }
  .inspectors { padding: 24px 18px; border-right: 1px solid var(--line); overflow: auto; }
  h2 { margin: 8px 0 24px; font-size: 22px; }
  .caption { font-size: 14px; margin-bottom: 12px; }
  .holes { display: grid; gap: 5px; }
  .holes button { justify-content: space-between; padding-inline: 14px; font-weight: bold; }
  .holes span, .reading2d { font: 13px monospace; }
  .inspectors button, .dims, select { border: 1px solid var(--line); }
  .holes button[aria-pressed=true], .dims[aria-pressed=true] { color: var(--bg); background: var(--fg); }
  .reading2d { margin: 20px 0 12px; padding-top: 16px; border-top: 1px solid var(--line); }
  .reading2d small { letter-spacing: 1px; }
  .reading2d b { display: block; font: 600 23px Arial; letter-spacing: -0.7px; margin: 7px 0; }
  .clear { width: 100%; }
  @media (max-width: 760px) and (min-height: 481px) {
    .work { grid-template-columns: 1fr; grid-template-rows: 1fr auto; }
    .sheet, .zoom { grid-area: 1 / 1; }
    .inspectors { grid-area: 2 / 1; border: 0; border-top: 1px solid var(--line); padding: 12px; }
    .clear { position: absolute; right: 12px; bottom: 49px; width: auto; font-size: 12px; }
    .reading2d { margin: 12px 0 0; padding: 0; border: 0; }
    .reading2d b { font-size: 20px; }
  }
  @media (max-width: 760px), (max-height: 600px) {
    h2 { margin: 0 0 6px; font-size: 18px; }
    .inspectors > small, .holes span, .dims svg { display: none; }
    .holes { grid-template-columns: repeat(5, 1fr); }
    .holes button { justify-content: center; padding-inline: 5px; }
    .reading2d { font-size: 12px; }
    .zoom { margin: 4px; }
  }
  @media (max-width: 370px) {
    .dims { font-size: 12px; padding-inline: 5px; }
    .reading2d b { font-size: 18px; }
    .clear { padding-inline: 7px; font-size: 11px; }
  }
  @media (max-height: 480px) {
    .work { grid-template-columns: 235px 1fr; }
    .inspectors { padding: 10px; }
    .reading2d { margin: 9px 0; padding-top: 7px; }
    .reading2d b { font-size: 19px; }
    .zoom { place-self: end start; }
  }
</style>
