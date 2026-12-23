<script lang="ts">
  let { start }: { start: (file: File | undefined, project: boolean) => void } = $props()
  let dialog: HTMLDialogElement
  let source = $state.raw<File>()

  let project = $state(false)
  let schema = $state<string>()

  export function show(file?: File, isProject = false, declared?:string) {
    schema = declared
    project = isProject
    source = file
    dialog.showModal()
  }
  function accept() {
    dialog.close()
    start(source, project)
    source = undefined
  }
</script>

<dialog bind:this={dialog} aria-labelledby="step-title">
  <small>{project ? 'KERFMESH · PROJECT' : 'STEP · PREVIEW'}</small>
  <h2 id="step-title">{source?.name ?? 'Measure a 25 mm gap'}</h2>
  {#if project}
    <p>Open a trusted project to restore its embedded model, visibility and applied physical settings. This replaces the current model.</p>
  {:else if source}
    {#if schema}<p class="notice">Declared schema · {schema}</p>{/if}
    <p>Open a trusted STEP file up to 25 MiB. Explore parts in Structure or select two CAD faces to measure their gap. Files without a verified assembly tree use generic solid labels.</p>
  {:else}
    <svg viewBox="0 0 320 96" role="img" aria-label="Two cylinders with a 25 mm gap">
      <g stroke="currentColor" fill="var(--bg)" stroke-width="1.4">
        {#each [[55,27],[255,37]] as [x,r]}
          <path d={'M'+(x-r)+' 22 v49 a'+r+' 12 0 0 0 '+2*r+' 0 V22'} fill="var(--canvas)" />
          <ellipse cx={x} cy="22" rx={r} ry="12"/>
        {/each}
        <path d="M82 55H218 M91 51l-9 4 9 4 M209 51l9 4-9 4" fill="none"/>
      </g>
      <text x="150" y="46" fill="currentColor" text-anchor="middle" font-size="14">25 mm</text>
    </svg>
    <p>Tap the curved side of each cylinder to measure the gap. Select a cylinder in Structure and open Properties to inspect its area and volume.</p>
  {/if}
    <p class="notice">{project ? 'STEP projects load' : 'Loads'} Open CASCADE from GitHub or UNPKG on demand (about 23 MB). Your model stays on this device. Allow extra time on phones.</p>
  <details>
    <summary>Engine, licenses &amp; source</summary>
    <p>Uses Open CASCADE Technology © Open CASCADE SAS under LGPL 2.1 with the OCCT exception. Replicad bindings by Steve Genoud, LGPL 2.1. KerfMesh adjusts memory limits locally.</p>
    <a href="https://github.com/sgenoud/replicad/blob/5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c/packages/replicad-opencascadejs/LICENSE" target="_blank" rel="noreferrer">LGPL 2.1</a> ·
    <a href="https://github.com/Open-Cascade-SAS/OCCT/blob/b8f597c677811d1f9f4d8a97f5ae2825c0353a42/OCCT_LGPL_EXCEPTION.txt" target="_blank" rel="noreferrer">OCCT exception</a> ·
    <a href="https://github.com/KerfMesh/KerfMesh-/blob/main/experiments/occt/PREVIEW.md" target="_blank" rel="noreferrer">Source &amp; replacement</a>
  </details>
  <div>
    <button onclick={() => dialog.close()}>Cancel</button>
    <button class="primary" onclick={accept}>{project ? 'Open project' : source ? 'Open STEP' : 'Try STEP sample'}</button>
  </div>
</dialog>

<style>
  dialog { width: min(420px, 96vw); max-height: 94dvh; border: 1px solid var(--line);
    color: var(--fg); background: var(--bg); padding: 22px; border-radius: 16px; }
  dialog::backdrop { background: #0007; }
  h2 { font-size: 22px; overflow-wrap: anywhere; margin: 7px 0 14px; }
  svg { background: var(--canvas); border-radius: 10px; width: 100%; max-height: 15dvh; }
  p { line-height: 1.45; margin: 12px 0; }
  .notice, details { overflow-wrap:anywhere; font-size: 13px; color: var(--muted); }
  summary { cursor: pointer; }
  a { color: inherit; }
  div { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
</style>
