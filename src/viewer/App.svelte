<script lang="ts">
  import { onMount } from 'svelte'
  import { Assembly, createViewer, sample, read, type Renderer, type Part } from '../sdk'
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
  let view = $state('iso'),
    collapsed = $state(false)
  onMount(() => {
    try {
      dark = localStorage.getItem('km') === 'dark'
    } catch {}
    try {
      viewer = createViewer(canvas, (x) => {
        id = x
        sync()
      })
      viewer.load(doc.parts)
      sync()
    } catch {
      error = 'WebGL 2 is unavailable. Open in a browser with hardware acceleration.'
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
  function fit(v = 'iso') {
    view = v
    viewer.fit(v)
  }
  function load(parts: Part[], name: string, isDemo = false) {
    viewer.load(parts)
    doc = new Assembly(parts)
    id = ''
    demo = isDemo
    model = name
    lift = 0
    view = 'iso'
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
      error = e instanceof Error ? e.message : 'Cannot read model'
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
<main class={{ dark }}>
  <header>
    <strong
      ><svg width="30" height="30" viewBox="0 0 30 30" fill="currentColor"
        ><path d="M1 4h6v22H1zM10 13l9-9h9L17 15l11 11h-9l-9-9z" /></svg
      >KerfMesh</strong
    >
    <span class="tag">VIEWER &nbsp; 0.1</span>
    <div class="spacer"></div>
    {#if !demo}<button onclick={() => load(sample(), 'Drive assembly', true)}>Sample</button>{/if}
    <button class="theme" title="Switch theme" aria-label="Switch theme" onclick={theme}
      >{@render icon('M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 2v20M15 3v18M18 4v16M20 6v12')}</button
    >
    <input hidden type="file" accept=".glb,.stl" bind:this={input} onchange={choose} />
    <button class="primary" onclick={() => input.click()}
      >{@render icon('M3 19V5h7l2 3h9v11H3ZM12 17v-6m-3 3 3-3 3 3')}Open file</button
    >
  </header>
  <section class={{ collapsed }}>
    <aside>
      <div class="row">
        <small>STRUCTURE</small><span class="spacer"></span><button
          aria-label="Toggle parts"
          onclick={() => (collapsed = !collapsed)}
          >{@render icon(collapsed ? 'M8 5l7 7-7 7' : 'M16 5l-7 7 7 7')}</button
        >
      </div>
      {#if !collapsed}
        <h2 title={model}>{model}</h2>
        <div class="tree">
          {#each doc.parts as part}
            <button
              class={{ active: id === part.id, off: doc.hidden.has(part.id) }}
              onclick={() => {
                id = id === part.id ? '' : part.id
                sync()
              }}
            >
              {@render icon('M12 2l9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10')}
              <span>{part.name}</span>
            </button>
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
        <div class="details">
          <small>BOUNDS &nbsp; / &nbsp; MM</small>
          <p>{selected?.name ?? 'Visible assembly'}</p>
          <div class="row">
            {#each dimensions as n, i}<div><small>{'XYZ'[i]}</small> {n.toFixed(2)}</div>{/each}
          </div>
        </div>
      {/if}
    </aside>
    <article>
      <canvas aria-label="3D model viewport" bind:this={canvas}></canvas>
      <nav>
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
        <button onclick={() => fit(view)}
          >{@render icon('M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')}Fit</button
        >
        <select aria-label="Camera view" bind:value={view} onchange={(e) => fit(e.currentTarget.value)}
          ><option value="iso">Isometric</option><option value="top">Top</option><option value="front"
            >Front</option
          ></select
        >
      </nav>
      {#if demo}<label
          >Explode <input
            type="range"
            min="0"
            max="1"
            step=".01"
            bind:value={lift}
            oninput={(e) => {
              lift = +e.currentTarget.value
              sync()
              fit(view)
            }}
          /><output>{Math.round(lift * 100)}%</output></label
        >{/if}
      {#if error}<button class="error" onclick={() => (error = '')}>{error} ×</button>{/if}
    </article>
  </section>
  <footer>
    <span>● &nbsp; Local</span>{doc.parts.length - doc.hidden.size} / {doc.parts.length} parts
    <span>{triangles.toLocaleString('en-US')} triangles</span>
    <div class="spacer"></div>
    <span class="hint"
      >Drag to orbit &nbsp; · &nbsp; Right drag to pan &nbsp; · &nbsp; Scroll to zoom</span
    >
  </footer>
  {#if pending || busy}
    <div class="overlay">
      <div class="dialog">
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
