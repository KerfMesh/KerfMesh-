<script lang="ts">
  import { tick } from 'svelte'
  import type { DocumentEdit, DocumentSession, DocumentSnapshot } from '../sdk'

  let { session }: { session: DocumentSession } = $props()
  let modal: HTMLDialogElement
  let base = $state.raw<DocumentSnapshot>()
  let hidden = $state.raw(new Set<string>())
  let history = $state(false), query = $state(''), conflict = $state(false)
  let matches = $derived(base?.parts.filter(p =>
    [p.name, ...(p.groups?.map(g => g.name) ?? [])].some(name =>
      name.toLowerCase().includes(query.trim().toLowerCase()))) ?? [])
  let changed = $derived(base?.parts.filter(p => base?.hidden.has(p.id) !== hidden.has(p.id)).length ?? 0)

  /** Open a detached draft. No visibility is published until Apply. */
  export async function open(): Promise<void> {
    base = session.current
    hidden = new Set(base.hidden)
    history = conflict = false
    query = ''
    await tick()
    modal.showModal()
  }

  function toggle(id: string) {
    const draft = new Set(hidden)
    if (draft.has(id)) draft.delete(id)
    else draft.add(id)
    hidden = draft
  }

  function bulk(visible: boolean) {
    const draft = new Set(hidden)
    for (const { id } of matches) {
      if (visible) draft.delete(id)
      else draft.add(id)
    }
    hidden = draft
  }

  function commit(edit: DocumentEdit) {
    if (!base || !session.edit(base, edit)) {
      conflict = true
      return
    }
    modal.close()
  }
</script>

<dialog bind:this={modal} aria-label="Visibility & history" onclose={() => base = undefined}>
  {#if base}
    <div class="heading">
      <div>
        <h2>Visibility &amp; history</h2>
        <div class="file" title={base.name}>{base.name} · Revision {base.revision}</div>
      </div>
      <button aria-label="Close visibility" onclick={() => modal.close()}>×</button>
    </div>
    <div class="tabs" role="group" aria-label="Visibility controls">
      <button aria-pressed={!history} onclick={() => history = false}>Parts</button>
      <button aria-pressed={history} onclick={() => history = true}>History</button>
    </div>
    {#if conflict}
      <p role="alert">The model changed. Reopen this panel to use its latest version.</p>
    {:else if history}
      <p>{changed ? 'Return to Parts to apply or reset your draft before restoring.' : 'Choose a state to restore its visible parts.'}</p>
      <div class="list" role="group" aria-label="Visibility history">
        {#each base.steps.slice().reverse() as step (step.key)}
          <button class="step" aria-current={step.key === base.steps[base.position].key ? 'step' : undefined}
            disabled={step.key === base.steps[base.position].key || !!changed} onclick={() => commit({ type: 'restore', key: step.key })}>
            <span class="number">{step.key}</span>
            <span class="title">{step.label}{#if step.key === base.steps[base.position].key}<em>Current</em>{/if}</span>
            <span class="count">{step.visible} / {base.parts.length}</span>
          </button>
        {/each}
      </div>
    {:else}
      <div class="filter">
        <input type="search" placeholder="Filter parts or groups" aria-label="Filter visibility" bind:value={query}/>
        <button disabled={!matches.length} onclick={() => bulk(true)}>Show {query.trim() ? 'matches' : 'all'}</button>
        <button disabled={!matches.length} onclick={() => bulk(false)}>Hide {query.trim() ? 'matches' : 'all'}</button>
      </div>
      <div class="list">
        {#each matches as part (part.id)}
          <label>
            <input type="checkbox" checked={!hidden.has(part.id)} aria-label={'Show ' + part.name}
              onchange={() => toggle(part.id)} />
            <span class="title">{part.name}
              {#if part.groups?.length}<span class="path">{part.groups.map(g => g.name).join(' / ')}</span>{/if}
            </span>
            {#if base.hidden.has(part.id) !== hidden.has(part.id)}
              <em>{hidden.has(part.id) ? 'Hide' : 'Show'}</em>
            {/if}
          </label>
        {:else}
          <p>No matching parts.</p>
        {/each}
      </div>
    {/if}
    <div class="bottom">
      {#if history || conflict}
        <span>Session only · Up to 50 edits</span>
        <button onclick={() => modal.close()}>Close</button>
      {:else}
        <span aria-live="polite">{base.parts.length - hidden.size} / {base.parts.length} visible</span>
        <button disabled={!changed} onclick={() => hidden = new Set(base?.hidden)}>Reset</button>
        <button class="primary" disabled={!changed} onclick={() => commit({ type: 'visibility', hidden })}>
          Apply{changed ? ' (' + changed + ')' : ''}
        </button>
      {/if}
    </div>
  {/if}
</dialog>

<style>
  dialog {
    width: min(500px, 96vw); max-width: 96vw; max-height: 94dvh; background: var(--bg); color: var(--fg);
    padding: 0; border-radius: 15px; border: 1px solid var(--line); box-shadow: 0 18px 80px #0003;
  }
  dialog[open] { display: flex; flex-direction: column; }
  dialog::backdrop { background: #0006; }
  .heading, .bottom, .filter, .tabs, .step, label {
    display: flex; gap: 10px; align-items: center; padding: 10px 18px;
  }
  .heading, .bottom { justify-content: space-between; padding-block: 14px; }
  .heading > div { min-width: 0; }
  .heading button { font-size: 23px; }
  h2 { font-size: 20px; margin: 0 0 5px; }
  .file { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .file, .path, .bottom > span, p { color: var(--muted); font-size: 13px; }
  .path { display: block; margin-top: 3px; }
  .tabs { padding-block: 0; border-bottom: 1px solid var(--line); }
  .tabs button { border-radius: 0; border-bottom: 2px solid transparent; color: var(--muted); }
  .tabs button[aria-pressed=true] { color: var(--fg); border-bottom-color: currentColor; font-weight: 600; }
  .filter input {
    min-width: 0; flex: 1; background: var(--canvas); color: inherit; padding: 9px;
    border: 1px solid var(--line); border-radius: 7px; font-size: 14px; cursor: text;
  }
  .filter button { padding: 10px 4px; font-size: 13px; white-space: nowrap; }
  .list { overflow-y: auto; max-height: 46dvh; min-height: 50px; overscroll-behavior: contain; }
  label, .step {
    width: 100%; position: static; transform: none; margin: 0; border: none; border-top: 1px solid var(--line);
    box-shadow: none; border-radius: 0; min-height: 48px; white-space: normal; text-align: left;
    cursor: pointer; font-size: 14px; max-width: none;
  }
  label:hover, .step[aria-current] { background: var(--canvas); }
  .step[aria-current] { opacity: 1; cursor: default; }
  .step:focus-visible { outline-offset: -3px; }
  input[type=checkbox] { width: 18px; height: 18px; flex: none; margin: 0; }
  .title, .bottom > span { flex: 1; overflow-wrap: anywhere; }
  .number, .count { font: 12px monospace; color: var(--muted); }
  .number { width: 20px; }
  em { display: inline-block; background: var(--fg); color: var(--bg); padding: 3px 7px; border-radius: 5px; font: 12px Arial; margin-left: 6px; }
  .bottom { border-top: 1px solid var(--line); }
  p { padding: 12px 18px; margin: 0; }
  @media (max-height: 480px), (max-width: 480px) {
    .heading, .bottom, .filter, .step, label { gap: 6px; padding: 7px 10px; }
    .tabs { padding-inline: 10px; }
    .filter { flex-wrap: wrap; }
    .filter input { font-size: 16px; min-width: 85px; }
    .bottom button { padding-inline: 8px; }
  }
</style>
