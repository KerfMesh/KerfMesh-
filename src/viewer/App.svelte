<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { Assembly, type ViewerServices, type Renderer, type Part, type View, type CubeFace, type Section, type Snap, type Reading } from '../sdk'
  import CommandPalette from '../workspace/CommandPalette.svelte'
  import ToolGroup from '../workspace/ToolGroup.svelte'
  import { viewerCommands } from './commands'
  import Orientation from './Orientation.svelte'
  import PartTree from './PartTree.svelte'
  import ViewportTools from './ViewportTools.svelte'
  import MeasurePanel from './MeasurePanel.svelte'
  import Dimension from './Dimension.svelte'
  import ThemeButton from '../workspace/ThemeButton.svelte'
  import AppBar from '../workspace/AppBar.svelte'
  import type { Navigation } from '../workspace/navigation'
  let { navigation, services }: {
    navigation: Navigation
    services: ViewerServices<HTMLCanvasElement, File>
  } = $props()
  const { createViewer, sample, read } = untrack(() => services)
  let canvas: HTMLCanvasElement, input: HTMLInputElement, viewer: Renderer
  let doc = $state(new Assembly(sample())),
    id = $state(''),
    dark = $derived(navigation.theme.dark),
    lift = $state(0),
    model = $state('Drive assembly'),
    demo = $state(true)
  let dimensions: number[] = $state([]),
    error = $state(''),
    pending: File | undefined = $state(),
    busy = $state(false),
    abort: AbortController
  let faces = $state.raw<CubeFace[]>([]),
    backend = $state(''),
    collapsed = $state(false),
    ready = $state(false)
  let measuring = $state(false), cutting = $state(false)
  let snap = $state<Snap>('surface')
  let unit = $state<'mm' | 'in'>('mm'), digits = $state(2), tray = $state(0)
  let result = $state.raw<Reading>({ markers: [] })
  let axis = $state<Section['axis']>('x'), percent = $state(50), flipped = $state(false)
  let offset = $state(0)

  const available = () => navigation.active && ready && !busy && !pending
  const commands = viewerCommands({
    available, document: () => doc, selected: () => id,
    measuring: () => measuring, cutting: () => cutting, expanded: () => !collapsed,
    toggleParts: () => { collapsed = !collapsed }, toggleMeasure, toggleCut, fit,
    history(action) {
      doc[action]()
      sync()
      fit()
    },
    visibility(action) {
      doc.apply(action, id)
      if (action !== 'isolate') id = ''
      sync()
      if (action !== 'hide') fit()
    },
  })

  function selectPart(partId: string) {
    if (measuring && snap === 'part') return viewer.measurePart(partId)
    id = id === partId ? '' : partId
    sync()
  }
  function chooseKind(kind: Snap) {
    snap = kind
    viewer.measure(kind, true)
  }
  function assemble() {
    if (!lift) return
    lift = 0
    sync()
    fit()
  }
  function toggleMeasure() {
    assemble()
    measuring = !measuring
    viewer.measure(measuring ? snap : null)
  }
  function updateCut() {
    offset = viewer.section(cutting ? { axis, fraction: percent / 100, flipped } : null)
  }
  function toggleCut() {
    assemble()
    cutting = !cutting
    updateCut()
  }
  onMount(() => {
    try {
      viewer = createViewer(canvas, (x) => {
        id = x
        sync()
      }, (next) => (faces = next), (value) => (result = value))
      viewer.load(doc.parts)
      backend = viewer.backend
      ready = true
      sync()
    } catch {
      error = 'Cannot start the 3D viewport. Try a browser with WebGL 2 or Canvas 2D.'
    }
    return () => {
      commands.dispose()
      viewer?.dispose()
      abort?.abort()
    }
  })
  function sync() {
    doc = Object.assign(new Assembly(doc.parts), doc)
    viewer?.sync(doc.hidden, id, dark, lift)
    dimensions = viewer?.size(id) ?? []
  }
  $effect(() => {
    const mode = dark
    untrack(() => viewer?.sync(doc.hidden, id, mode, lift))
  })
  function fit(v?: View) {
    viewer?.fit(v)
  }
  function load(parts: Part[], name: string, isDemo = false) {
    if (!ready) return
    viewer.load(parts)
    snap = 'surface'
    measuring = cutting = flipped = false
    axis = 'x'
    percent = 50
    doc = new Assembly(parts)
    id = ''
    demo = isDemo
    model = name
    lift = 0
    error = ''
    sync()
  }
  async function open(file: File, scale: number) {
    pending = undefined
    busy = true
    error = ''
    abort = new AbortController()
    try {
      load(await read(file, scale, abort.signal), file.name)
    } catch (e) {
      if (!abort.signal.aborted) {
        const reason = e instanceof Error ? e.message : 'Cannot read model'
        error = file.name + ' · ' + reason
      }
    } finally {
      busy = false
    }
  }
  function choose() {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (/\.stl$/i.test(file.name)) pending = file
    else open(file, 1)
  }
  let selected = $derived(doc.parts.find((p) => p.id === id))
  let inspectCount = $derived(selected ? selected.positions.length / 9 :
    doc.parts.reduce((n, p) => n + (doc.hidden.has(p.id) ? 0 : p.positions.length / 9), 0))
  let triangles = $derived(doc.parts.reduce((n, p) => n + p.positions.length / 9, 0))
</script>

{#snippet icon(d: string)}
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.65"
    stroke-linejoin="round"
    stroke-linecap="round"
    aria-hidden="true"><path {d} /></svg
  >
{/snippet}
<svelte:window onkeydown={(e) => {
  if (!navigation.active || e.key !== 'Escape' || document.querySelector('dialog[open]')) return
  if (busy) abort.abort()
  else if (pending) pending = undefined
  else if (error) error = ''
  else if (measuring) toggleMeasure()
  else if (cutting) toggleCut()
}} />
<main class={{ dark }}>
  <header inert={!!pending || busy}>
    <AppBar {navigation} />
    <div class="spacer"></div>
    <CommandPalette scope={commands} active={available} title="3D Viewer" />
    {#if !demo}<button disabled={!ready || busy} onclick={() => load(sample(), 'Drive assembly', true)}>Sample</button>{/if}
    <ThemeButton {navigation} />
    <input hidden type="file" accept=".glb,.stl" bind:this={input} onchange={choose} />
    <button class="primary" aria-label="Open file" disabled={!ready || busy} onclick={() => input.click()}
      >{@render icon('M3 19V5h7l2 3h9v11H3ZM12 17v-6m-3 3 3-3 3 3')}<span>Open file</span></button
    >
  </header>
  <section class={{ collapsed }} inert={!!pending || busy}>
    <aside>
      <div class="row">
        <small>STRUCTURE</small><span class="spacer"></span><button
          aria-label="Toggle parts" aria-expanded={!collapsed}
          onclick={() => commands.execute('structure')}
          >{@render icon(collapsed ? 'M8 5l7 7-7 7' : 'M16 5l-7 7 7 7')}</button
        >
      </div>
      {#if !collapsed}
        <h2 title={model}>{model}</h2>
        {#key doc.parts}<PartTree {doc} {id} {icon} partMode={measuring && snap === 'part'} select={selectPart} />{/key}
        <div class="actions">
          <ToolGroup scope={commands} slotName="parts" />
        </div>
        <div class="details" aria-label="Properties" role="region" aria-live="polite">
          <div class="summary">
            <small>PROPERTIES</small>
            <p>{selected?.name ?? 'Visible assembly'}</p>
            <div class="stat">Triangles <b>{inspectCount.toLocaleString('en-US')}</b></div>
          </div>
          <small>BOUNDS · MM</small>
          <div class="row">
            {#each dimensions as n, i}<div><small>{'XYZ'[i]}</small> {n.toFixed(2)}</div>{/each}
          </div>
        </div>
      {/if}
    </aside>
    <article>
      <canvas class={{ measuring }} aria-label="3D model viewport" bind:this={canvas}></canvas>
      <Dimension {result} {unit} {digits} {tray} />
      {#if ready}<Orientation {faces} onview={view => commands.execute(`view.${view}`)} />{/if}
      <ViewportTools {commands} {ready} />
      {#if measuring || cutting}
        <div class="inspect" bind:clientHeight={tray}>
          {#if measuring}
            <MeasurePanel bind:unit bind:digits {snap} {result} select={method => viewer.measureMethod(method)} choose={chooseKind} clear={() => viewer.measure(snap)} />
          {/if}
          {#if cutting}
            <div class="toolrow cut">
              <select aria-label="Section axis" value={axis} onchange={(e) => {
                axis = e.currentTarget.value as Section['axis']
                percent = 50
                updateCut()
              }}>
                {#each ['x','y','z'] as key}<option value={key}>{key.toUpperCase()}</option>{/each}
              </select>
              <input aria-label="Section position" aria-valuetext={offset.toFixed(2) + ' mm'}
                type="range" min="0" max="100" step="0.1" value={percent}
                oninput={(e) => { percent = +e.currentTarget.value; updateCut() }} />
              <span>{offset.toFixed(2)} mm</span>
              <button aria-pressed={flipped} class={{ active: flipped }}
                onclick={() => { flipped = !flipped; updateCut() }}>Flip</button>
            </div>
          {/if}
        </div>
      {:else if demo}<label
          >Explode <input
            type="range"
            min="0"
            max="1"
            step=".01"
            bind:value={lift}
            oninput={(e) => {
              lift = +e.currentTarget.value
              sync()
              fit()
            }}
          /><output>{Math.round(lift * 100)}%</output></label
        >{/if}
      {#if error}<div class="error" role="alert"><span>{error}</span>{#if ready}<button aria-label="Dismiss error" onclick={() => (error = '')}>×</button>{/if}</div>{/if}
    </article>
  </section>
  <footer>
    <span>{ready ? "Local · " + backend : "○ Unavailable"}</span>{doc.parts.length - doc.hidden.size} / {doc.parts.length} parts
    <span>{triangles.toLocaleString('en-US')} triangles</span>
    <div class="spacer"></div>
    <span class="hint"
      >Drag to orbit &nbsp; · &nbsp; Right drag to pan &nbsp; · &nbsp; Scroll to zoom</span
    >
  </footer>
  {#if pending || busy}
    <div class="overlay">
      <div class="dialog" role="dialog" aria-modal="true" aria-label={pending ? "Choose STL units" : "Opening model"}>
        {#if pending}
          <h2>Choose STL units</h2>
          <p>Which units did the source model use?</p>
          {#each [['mm', 0.001], ['cm', 0.01], ['m', 1], ['in', 0.0254]] as unit}
            <button class="primary" onclick={() => pending && open(pending, +unit[1])}>{unit[0]}</button>
          {/each}
          <button onclick={() => (pending = undefined)}>Cancel</button>
        {:else}Opening locally… <button onclick={() => abort.abort()}>Cancel</button>{/if}
      </div>
    </div>
  {/if}
</main>
