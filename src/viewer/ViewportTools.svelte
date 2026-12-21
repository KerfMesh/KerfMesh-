<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { Assembly, View } from '../sdk'
  let { doc, ready, measuring, cutting, toggleMeasure, toggleCut, fit, sync, icon }: {
    doc: Assembly; ready: boolean; measuring: boolean; cutting: boolean
    toggleMeasure: () => void; toggleCut: () => void; fit: (view?: View) => void
    sync: () => void; icon: Snippet<[string]>
  } = $props()
</script>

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
