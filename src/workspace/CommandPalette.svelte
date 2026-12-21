<script lang="ts" generics="Id extends string">
  import { onMount, tick } from 'svelte'
  import type { CommandInfo, CommandScope } from '../platform/commands'
  import { shortcut } from './shortcuts'

  let { scope, active, title }: {
    scope: CommandScope<Id>; active: () => boolean; title: string
  } = $props()
  const uid = $props.id()
  let dialog: HTMLDialogElement, input: HTMLInputElement
  let query = $state(''), cursor = $state(0), failure = $state('')
  let matches = $derived.by(() => {
    const words = query.toLowerCase().trim().split(/\s+/)
    return scope.items.filter(item => {
      const text = [item.label, item.group, item.keywords, item.shortcut].join(' ').toLowerCase()
      return words.every(word => text.includes(word))
    })
  })
  let enabled = $derived(matches.filter(item => !item.disabled?.()))
  let current = $derived(enabled[cursor] ?? enabled[0])
  const optionId = (id: Id) => uid + '-' + id

  onMount(() => scope.subscribe(event => {
    if (event.type === 'failed') {
      console.error('Command failed', event.id, event.error)
      failure = 'Could not run ' + scope.items.find(item => item.id === event.id)?.label
    }
  }))

  function open() {
    if (!active() || dialog.open) return
    query = ''
    cursor = 0
    dialog.showModal()
    input.focus()
    dialog.querySelector('.results')?.scrollTo(0, 0)
  }
  function choose(item?: CommandInfo<Id>) {
    if (item && !item.disabled?.()) {
      dialog.close()
      scope.execute(item.id)
    }
  }
  function keys(event: KeyboardEvent) {
    if (!active() || dialog.open) return
    const key = shortcut(event)
    if (!key) return
    if (key === 'palette') {
      event.preventDefault()
      open()
      return
    }
    const command = scope.items.find(item => item.shortcut === key)
    if (command && scope.execute(command.id)) event.preventDefault()
  }
  async function navigate(event: KeyboardEvent) {
    if (event.isComposing || !enabled.length) return
    if (event.key === 'Enter') {
      event.preventDefault()
      choose(current)
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    cursor = (cursor + (event.key === 'ArrowDown' ? 1 : -1) + enabled.length) % enabled.length
    await tick()
    if (current) document.getElementById(optionId(current.id))?.scrollIntoView({ block: 'nearest' })
  }
</script>

<svelte:window onkeydown={keys} />
<button class="launcher" aria-label="Commands" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k"
  title="Search commands (Ctrl or ⌘ K)" onclick={open}>
  <svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" fill="none" stroke-width="1.7" aria-hidden="true">
    <circle cx="8" cy="8" r="5.5"/><path d="m12 12 5.5 5.5"/>
  </svg>
  <span>Commands</span><kbd>Ctrl K</kbd>
</button>
<dialog bind:this={dialog} aria-label={title + ' commands'}>
  <div class="query">
    <input type="text" role="combobox" autocomplete="off" placeholder="Find a command…"
      aria-label="Find a command" aria-expanded="true" aria-autocomplete="list" aria-controls={uid}
      aria-activedescendant={current ? optionId(current.id) : undefined}
      bind:this={input} bind:value={query} oninput={() => { cursor = 0 }} onkeydown={navigate} />
    <button aria-label="Close commands" onclick={() => dialog.close()}>×</button>
  </div>
  <div class="results" role="listbox" aria-label={title} id={uid}>
    {#each matches as item (item.id)}
      <button role="option" tabindex="-1" id={optionId(item.id)}
        aria-selected={current?.id === item.id} disabled={!!item.disabled?.()}
        onclick={() => choose(item)}>
        <span class="group">{item.group}</span>
        <span class="name">{item.label}
          {#if item.disabled?.()}<span class="reason">{item.disabled?.()}</span>{/if}
        </span>
        {#if item.pressed?.()}<span class="on">On</span>{/if}
        {#if item.shortcut}<kbd>{item.shortcut.replace('Mod', 'Ctrl')}</kbd>{/if}
      </button>
    {/each}
  </div>
  {#if !matches.length}<p role="status">No matching commands in {title}.</p>{/if}
  <div class="guide">
    <span>{title}</span>
    <span>↑ ↓ Navigate &nbsp; ↵ Run &nbsp; Esc Close</span>
  </div>
</dialog>
{#if failure}
  <div class="launch-error" role="alert">{failure}
    <button onclick={() => failure = ''}>Dismiss</button>
  </div>
{/if}

<style>
  .launcher { border: 1px solid var(--line); padding: 7px 10px; gap: 8px; color: var(--muted); }
  .launcher span { margin-right: 14px; font-size: 13px; }
  kbd { font: 12px monospace; border: 1px solid var(--line); padding: 2px 5px; border-radius: 4px; }
  dialog {
    background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 14px;
    padding: 0; width: min(530px, 94vw); max-width: 94vw; max-height: 92dvh;
    box-shadow: 0 18px 80px #0003;
  }
  dialog::backdrop { background: #0006; }
  .query, .guide { display: flex; gap: 6px; align-items: center; padding: 8px 14px; }
  .query { border-bottom: 1px solid var(--line); }
  .query button { font-size: 21px; padding: 6px 12px; }
  input { flex: 1; min-width: 0; background: transparent; color: inherit; font: 16px Arial; cursor: text; border: 0; padding: 9px; }
  input:focus-visible { outline: none; }
  .query:focus-within { border-color: var(--fg); }
  .results { max-height: min(420px, 92dvh - 110px); overflow-y: auto; padding: 6px; overscroll-behavior: contain; }
  .results button { width: 100%; min-height: 46px; text-align: left; gap: 10px; }
  .results button[aria-selected=true] { background: var(--fg); color: var(--bg); }
  .results button:disabled { opacity: 1; color: var(--muted); }
  .group { width: 70px; font: 11px monospace; text-transform: uppercase; }
  .name { flex: 1; font-weight: 600; }
  .reason { display: block; font-size: 12px; margin-top: 3px; font-weight: 400; }
  .on { font-size: 12px; }
  .guide { justify-content: space-between; color: var(--muted); font: 12px monospace; border-top: 1px solid var(--line); }
  p { text-align: center; padding: 18px; }
  @media (max-width: 950px) {
    .launcher { border: 0; padding: 8px; }
    .launcher span, .launcher kbd { display: none; }
  }
  @media (max-width: 460px) {
    .launcher { padding-inline: 5px; }
    .guide span:last-child { display: none; }
    .group { width: 53px; font-size: 10px; }
    .results button { gap: 6px; }
  }
</style>
