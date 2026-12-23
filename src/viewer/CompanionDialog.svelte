<script lang="ts">
  let { resume }: { resume:(source:File, files:File[])=>void } = $props()
  let dialog: HTMLDialogElement
  let picker = $state.raw<HTMLInputElement>()!
  let request = $state.raw<{source:File; selected:File[]; missing:string[]; sample?:File[]}>()
  let warning = $state('')

  export function show(source:File, selected:File[], missing:string[], sample?:File[]) {
    request = {source,selected,missing,sample}
    warning = ''
    dialog.showModal()
  }

  function add(files:File[]) {
    if (!request || !files.length) return
    const seen = new Set<string>()
    for (const file of files) {
      if (seen.has(file.name) || !request.missing.includes(file.name)) {
        warning = 'Choose only the listed files, once each. Check the name of ' + file.name + '.'
        return
      }
      seen.add(file.name)
    }
    const {source,selected} = request
    dialog.close()
    request = undefined
    resume(source,[...selected,...files])
  }
</script>

<dialog bind:this={dialog} aria-labelledby="gltf-title" oncancel={() => request=undefined}>
  <small>glTF 2.0 · LOCAL IMPORT</small>
  <h2 id="gltf-title">Add companion files</h2>
  {#if request}
    <p><b>{request.source.name}</b> needs {request.missing.length === 1 ? 'one more file' : request.missing.length+' more files'}.</p>
    <ul>
      {#each request.missing as name}<li>{name}</li>{/each}
    </ul>
    <p class="note">Files stay on this device. The 25 MiB limit includes all files. Images are saved with the project. The Viewer displays base colors and PNG or JPEG textures.</p>
    {#if warning}<p role="alert">{warning}</p>{/if}
    <div>
      <button onclick={() => { dialog.close(); request=undefined }}>Cancel</button>
      {#if request.sample}
        <button class="primary" onclick={() => add(request?.sample ?? [])}>Use sample files</button>
      {:else}
        <input type="file" hidden multiple bind:this={picker} onchange={()=>{
          const files = Array.from(picker.files ?? [])
          picker.value = ''
          add(files)
        }} />
        <button class="primary" onclick={() => picker.click()}>Add files</button>
      {/if}
    </div>
  {/if}
</dialog>

<style>
  dialog { width:min(408px,94vw); max-height:92dvh; padding:22px; border:1px solid var(--line);
    color:var(--fg); background:var(--bg); border-radius:16px; overflow-wrap:anywhere; }
  dialog::backdrop { background:#0007 }
  small { letter-spacing:.08em; color:var(--muted) }
  h2 { margin:8px 0 18px; font-size:21px }
  p { line-height:1.45 }
  .note { font-size:13px; color:var(--muted) }
  ul { list-style:none; padding:0; border:1px solid var(--line); border-radius:8px; max-height:30dvh; overflow:auto }
  li { padding:10px 12px; font:13px monospace }
  li+li { border-top:1px solid var(--line) }
  div { display:flex; justify-content:flex-end; gap:8px; margin-top:18px }
</style>
