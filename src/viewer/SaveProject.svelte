<script lang="ts">
 import {saveAccess} from './save-access'
  import { onDestroy } from 'svelte'
  import { packDimensions, type Part, type SavedDimension, projectBase, projectExtension, writeProject, type ProjectState } from '../sdk'
  import { download, locationPicker, writeToLocation } from './destination'

  let dialog: HTMLDialogElement
  let job: AbortController | undefined
  let archive = $state.raw<Blob>()
  let count = $state(0),saved=$state(0)
  let manifest = $state.raw<ProjectState>()
  let title = $state(''), error = $state(''), saving = $state(false)
  let picker = $state.raw<ReturnType<typeof locationPicker>>()
  const base = $derived(projectBase(title))
  const invalid = $derived(!base || /^[.]+$|[\\/:*?"<>|\u0000-\u001f]/.test(base))
  const file = $derived(archive && !invalid ? new File([archive], base + projectExtension, { type: archive.type }) : undefined)
  const shareable = $derived(!!file && !!navigator.share && navigator.canShare?.({ files: [file] }))

  function clear() {
    job?.abort()
    job = undefined
    archive = manifest = undefined
  }
  onDestroy(clear)
  const permit=saveAccess()

  export async function show(source: File, inputs: ProjectState, suggested: string, companions: readonly File[],
      parts:readonly Part[],rows:SavedDimension[]) {
    saved=rows.length
    count = companions.length
    clear()
    const request = job = new AbortController()
    manifest = inputs
    picker = locationPicker()
    title = projectBase(suggested.replace(/\.(?:step|stp|gltf|glb|stl|obj|zip|bin)$/i, '')).replace(/[\\/:*?"<>|]/g, '-').slice(0, 120)
    error = ''
    saving = false
    dialog.showModal()
    try {
      const state=rows.length?{...inputs,annotations:await packDimensions(parts,rows,request.signal)}:inputs
      const data = await writeProject(source,state,request.signal,companions)
      if (!request.signal.aborted) archive = data
    } catch (e) {
      if (!request.signal.aborted) error = e instanceof Error ? e.message : 'Cannot prepare project'
    }
  }

  async function save(mode: 'location' | 'download' | 'share') {
    if (!file || saving) return
    saving = true
    error = ''
    try {
      if (mode === 'location' && picker) await writeToLocation(file, picker)
      else if (mode === 'share') await navigator.share({ files: [file] })
      else download(file)
      dialog.close()
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError'))
        error = 'Could not save there. Choose a different .km filename or use Download.'
    } finally { saving = false }
  }
</script>

<dialog bind:this={dialog} aria-labelledby="save-title" onclose={clear}
  oncancel={e => { if (saving) e.preventDefault() }}>
  <small>KERFMESH · PROJECT</small>
  <h2 id="save-title">Save project as</h2>
  <label for="project-name">File name</label>
  <div class="name">
    <input id="project-name" bind:value={title} maxlength="120" disabled={saving} aria-invalid={invalid} />
    <span>{projectExtension}</span>
  </div>
  {#if invalid}<p role="alert">Enter a valid file name.</p>{/if}
  {#if manifest}
    <div class="contents">
      <strong>{manifest.sourceName}</strong>
      <span>{manifest.occurrenceIds.length} {manifest.occurrenceIds.length === 1 ? 'part' : 'parts'} · {manifest.hidden.length} hidden</span>
      {#if saved}<span>{saved} saved {saved===1?'dimension':'dimensions'} · includes notes and hidden labels</span>{/if}
      {#if count}<span>{count} companion {count === 1 ? 'file' : 'files'} included</span>{/if}
      {#if manifest.motion}
        <span>Joint motion · {manifest.motion.kind}{manifest.motion.links ? ' · ' + manifest.motion.links.length + ' followers' : ''}</span>
      {/if}
      {#if /\.st(ep|p)$/i.test(manifest.sourceName)}
        <span>{manifest.assignments.length} {manifest.assignments.length === 1 ? 'material assignment' : 'material assignments'}</span>
        <span>Gravity XYZ · {manifest.gravityMps2.join(', ')} m/s²</span>
      {/if}
    </div>
  {/if}
  <p>One file includes the original model and applied settings. Keep it private if your model is confidential.</p>
  {#if error}<p role="alert">{error}</p>
  {:else if !archive}<p role="status">Preparing project…</p>
  {:else if !picker}<p>Your browser controls the download location.{shareable ? ' You can also choose a files app from Share.' : ''}</p>{/if}
  <div class="destinations">
    <button disabled={saving} onclick={() => dialog.close()}>Cancel</button>
    {#if shareable && !picker}<button disabled={saving} onclick={() => permit(()=>save('share'))}>Share</button>{/if}
    <button class={{ primary: !picker }} disabled={!file || saving} onclick={() => permit(()=>save('download'))}>Download</button>
    {#if picker}
      <button class="primary" disabled={!file || saving} onclick={() => permit(()=>save('location'))}>Choose location</button>
    {/if}
  </div>
</dialog>

<style>
  dialog { width: min(430px, 94vw); max-height: 94dvh; padding: clamp(15px,4vw,24px);
    color: var(--fg); background: var(--bg); border: 1px solid var(--line); border-radius: 18px; }
  dialog::backdrop { background: #0008; }
  h2 { margin: 6px 0 20px; font-size: 23px; letter-spacing: -.6px; }
  label, p, .name { position: static; display: block; transform: none; border: 0; padding: 0; box-shadow: none;
    font-size: 13px; line-height: 1.5; color: var(--muted); }
  .name { display: flex; align-items: center; padding: 0 10px; margin: 5px 0 16px; border: 1px solid var(--line); border-radius: 8px; }
  .name:focus-within { outline: 2px solid var(--fg); }
  .name input:focus-visible { outline: none; }
  input { font-size: 16px; color: var(--fg); background: transparent; flex: 1; min-width: 0; padding: 12px 0; border: 0; }
  .contents { background: linear-gradient(125deg,#191b1f,#30333a); padding: 16px; display: grid; gap: 6px;
    font-size: 13px; color: #d4d7db; border-radius: 12px; overflow-wrap: anywhere; }
  strong { color: white; font-size: 16px; margin-bottom: 4px; }
  .destinations { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 18px; }
  button { font-size: 13px; padding-inline: 9px; }
  button:first-child { margin-right: auto; }
  button:not(.primary) { border: 1px solid var(--line); }
  @media(max-width: 380px) {
    .destinations { display: grid; grid-template-columns: 1fr 1fr; }
    .destinations button { margin: 0; }
    .destinations button.primary { grid-column: 1 / -1; }
  }
  p[role=alert] { font-weight: 600; color: var(--fg); }
</style>
