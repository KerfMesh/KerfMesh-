<script lang="ts">
  import { onMount } from 'svelte'
  import { Assembly, structure, createViewer, sample, read, type Renderer, type Part, type View, type CubeFace, type Section, type Snap, type Reading } from '../sdk'
  import Orientation from './Orientation.svelte'
  import './style.css'
  let canvas: HTMLCanvasElement, input: HTMLInputElement, viewer: Renderer
  let doc = $state(new Assembly(sample())),
    id = $state(''),
    dark = $state(false),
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
    query = $state(''),
    ready = $state(false)
  let folded = $state.raw(new Set<string>())
  let measuring = $state(false), cutting = $state(false)
  let snap = $state<Snap>('surface')
  let result = $state.raw<Reading>({ markers: [] })
  let axis = $state<Section['axis']>('x'), percent = $state(50), flipped = $state(false)
  let offset = $state(0)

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
      dark = localStorage.getItem('km') === 'dark'
    } catch {}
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
      viewer?.dispose()
      abort?.abort()
    }
  })
  function sync() {
    doc = Object.assign(new Assembly(doc.parts), doc)
    viewer?.sync(doc.hidden, id, dark, lift)
    dimensions = viewer?.size(id) ?? []
  }
  function theme() {
    dark = !dark
    try {
      localStorage.setItem('km', dark ? 'dark' : 'light')
    } catch {}
    sync()
  }
  function fit(v?: View) {
    viewer?.fit(v)
  }
  function load(parts: Part[], name: string, isDemo = false) {
    if (!ready) return
    viewer.load(parts)
    measuring = cutting = flipped = false
    axis = 'x'
    percent = 50
    folded = new Set()
    query = ''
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
  let tree = $derived(structure(doc.parts, query, folded))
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
  if (e.key !== 'Escape') return
  if (busy) abort.abort()
  else if (pending) pending = undefined
  else if (error) error = ''
  else if (measuring) toggleMeasure()
  else if (cutting) toggleCut()
}} />
<main class={{ dark }}>
  <header inert={!!pending || busy}>
    <strong
      ><svg width="30" height="30" viewBox="0 0 30 30" fill="currentColor"
        ><path d="M1 4h6v22H1zM10 13l9-9h9L17 15l11 11h-9l-9-9z" /></svg
      >KerfMesh</strong
    >
    <span class="tag">VIEWER &nbsp; 0.3 PILOT</span>
    <div class="spacer"></div>
    {#if !demo}<button disabled={!ready || busy} onclick={() => load(sample(), 'Drive assembly', true)}>Sample</button>{/if}
    <button class="theme" title="Switch theme" aria-label="Switch theme" onclick={theme}
      >{@render icon('M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 2v20M15 3v18M18 4v16M20 6v12')}</button
    >
    <input hidden type="file" accept=".glb,.stl" bind:this={input} onchange={choose} />
    <button class="primary" disabled={!ready || busy} onclick={() => input.click()}
      >{@render icon('M3 19V5h7l2 3h9v11H3ZM12 17v-6m-3 3 3-3 3 3')}Open file</button
    >
  </header>
  <section class={{ collapsed }} inert={!!pending || busy}>
    <aside>
      <div class="row">
        <small>STRUCTURE</small><span class="spacer"></span><button
          aria-label="Toggle parts" aria-expanded={!collapsed}
          onclick={() => (collapsed = !collapsed)}
          >{@render icon(collapsed ? 'M8 5l7 7-7 7' : 'M16 5l-7 7 7 7')}</button
        >
      </div>
      {#if !collapsed}
        <h2 title={model}>{model}</h2>
        <div class="part-search">
          <input type="search" aria-label="Search parts" placeholder="Search parts…" bind:value={query} />
          <small>{tree.count} / {doc.parts.length}</small>
        </div>
        <div class="tree">
          {#each tree.rows as row ('part' in row ? 'p' + row.part.id : row.group.id)}
            {#if 'group' in row}
              <button class="branch" style:padding-left={Math.min(row.depth, 6) * 12 + 8 + 'px'} aria-expanded={row.expanded}
                disabled={!!query.trim()} onclick={() => {
                  const next = new Set(folded)
                  if (row.expanded) next.add(row.group.id)
                  else next.delete(row.group.id)
                  folded = next
                }}>
                {@render icon(row.expanded ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6')}
                <span>{row.group.name}</span>
              </button>
            {:else}
              <button
                style:padding-left={Math.min(row.depth, 6) * 12 + 8 + 'px'}
                class={{ active: id === row.part.id, off: doc.hidden.has(row.part.id) }}
                aria-pressed={id === row.part.id}
                title={row.part.name + (doc.hidden.has(row.part.id) ? " (hidden)" : "")}
                onclick={() => {
                  id = id === row.part.id ? '' : row.part.id
                  sync()
                }}
              >
                {@render icon('M12 2l9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10')}
                <span>{row.part.name}</span>
              </button>
            {/if}
          {:else}
            <p class="empty">No matching parts.</p>
          {/each}
        </div>
        <div class="actions">
          <button
            disabled={!id || doc.hidden.has(id)}
            onclick={() => {
              doc.apply('hide', id)
              id = ''
              sync()
            }}>Hide</button
          >
          <button
            disabled={!id}
            onclick={() => {
              doc.apply('isolate', id)
              sync()
              fit()
            }}>Isolate</button
          >
          <button
            disabled={!doc.hidden.size}
            onclick={() => {
              doc.apply('show', '')
              id = ''
              sync()
              fit()
            }}>Show all</button
          >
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
      {#if result.markers.length}
        <svg class="dimension" aria-hidden="true">
          {#if result.markers.length === 2}
            {#each [5, 2] as stroke}
              <line x1={result.markers[0].x*100 + '%'} y1={result.markers[0].y*100 + '%'} x2={result.markers[1].x*100 + '%'} y2={result.markers[1].y*100 + '%'}
                stroke-width={stroke} stroke={stroke === 5 ? 'white' : 'black'} />
            {/each}
          {/if}
          {#each result.markers as point}
            <circle cx={point.x*100 + '%'} cy={point.y*100 + '%'} r="5" stroke="white" stroke-width="2" fill="black" />
          {/each}
        </svg>
      {/if}
      {#if ready}<Orientation {faces} onview={fit} />{/if}
      <nav aria-label="Viewport tools">
        <button
          title="Undo"
          aria-label="Undo"
          disabled={!doc.past.length}
          onclick={() => {
            doc.undo()
            sync()
            fit()
          }}>{@render icon('M9 4L3 10l6 6M3 10h11q7 0 7 9')}</button
        >
        <button
          title="Redo"
          aria-label="Redo"
          disabled={!doc.future.length}
          onclick={() => {
            doc.redo()
            sync()
            fit()
          }}>{@render icon('M15 4l6 6-6 6m6-6H10q-7 0-7 9')}</button
        >
        <i></i>
        <button disabled={!ready || doc.hidden.size === doc.parts.length} onclick={() => fit()}
          >{@render icon('M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')}Fit</button
        >
        <select disabled={!ready} aria-label="Camera view" onchange={(e) => {
          fit(e.currentTarget.value as View)
          e.currentTarget.value = ''
        }}>
          <option value="" disabled selected>Views</option>
          <option value="iso">Isometric</option>
          <option value="front">Front</option>
          <option value="back">Back</option>
          <option value="left">Left</option>
          <option value="right">Right</option>
          <option value="top">Top</option>
          <option value="bottom">Bottom</option>
        </select>
        <i></i>
        <button title="Measure mesh distance" aria-label="Measure" aria-pressed={measuring}
          class={{ active: measuring }} disabled={!ready} onclick={toggleMeasure}>
          {@render icon('M2 16L16 2l6 6L8 22zM6 12l3 3m1-7 2 2m2-6 3 3')}
          <span>Measure</span>
        </button>
        <button title="Section plane" aria-label="Section" aria-pressed={cutting}
          class={{ active: cutting }} disabled={!ready} onclick={toggleCut}>
          {@render icon('M4 8V4h16v4M4 16v4h16v-4M2 12h20M8 20l4-4m2 4 4-4')}
          <span>Section</span>
        </button>
      </nav>
      {#if measuring || cutting}
        <div class="inspect">
          {#if measuring}
            <div class="toolrow">
              <select aria-label="Snap to" title="Surface hit or nearest vertex of the hit triangle"
                value={snap} onchange={(e) => {
                  snap = e.currentTarget.value as Snap
                  viewer.measure(snap)
                }}>
                <option value="surface">Surface</option>
                <option value="vertex">Vertex</option>
              </select>
              <div class="reading" role="status">
                <small>Mesh distance</small>
                <b>{result.mm !== undefined ? result.mm.toFixed(2) + ' mm' :
                   result.markers.length ? 'Pick second point' : 'Pick first point'}</b>
              </div>
              <button disabled={!result.markers.length} onclick={() => viewer.measure(snap)}>Clear</button>
            </div>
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
