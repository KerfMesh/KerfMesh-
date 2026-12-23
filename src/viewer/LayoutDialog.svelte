<script lang="ts">
  import { defaults, moveTool, type Layout, type Tool } from './layout'
  import type { viewerCommands } from './commands'

  let { layout, stacked, commands, apply, saved }: {
    layout: Layout; stacked: boolean; commands: ReturnType<typeof viewerCommands>
    apply: (draft: Layout) => void; saved: boolean
  } = $props()
  let modal: HTMLDialogElement
  let draft = $state(defaults())
  const enabled = (id: Tool) => !draft.hidden.includes(id)
  const name = (id: Tool) => id === 'views' ? 'Views menu' : id === 'display' ? 'Display mode' : commands.items.find(item => item.id === id)!.label
  const position = $derived(stacked ? draft.stack : draft.side)
  export function show() {
    draft = { ...layout }
    modal.showModal()
    modal.querySelector('.body')?.scrollTo(0, 0)
  }
</script>

<dialog bind:this={modal} aria-label="Workspace layout">
  <div class="heading">
    <div>Workspace layout</div>
    <button aria-label="Close layout" onclick={() => modal.close()}>×</button>
  </div>
  <div class="body">
    <small>STRUCTURE PANEL</small>
    <div class="dock">
      {#each (stacked ? ['top', 'bottom'] as const : ['left', 'right'] as const) as edge}
        <button aria-pressed={position === edge} class={{ active: position === edge }}
          onclick={() => {
            if (edge === 'left' || edge === 'right') draft.side = edge
            else draft.stack = edge
          }}>
          <svg width="23" height="18" viewBox="0 0 23 18" aria-hidden="true">
            <rect x="1" y="1" width="21" height="16" rx="2" stroke="currentColor" fill="none"/>
            <rect x={edge === 'right' ? 14 : 3} y={edge === 'bottom' ? 10 : 3}
              width={stacked ? 17 : 6} height={stacked ? 5 : 12} rx="1" fill="currentColor"/>
          </svg>
          {edge[0].toUpperCase() + edge.slice(1)}
        </button>
      {/each}
    </div>
    <p>Drag the divider or use its arrow keys to resize.</p>
    <div class="toolbar">
      <small>VIEWPORT TOOLS</small>
      <button class={{ active: draft.icons }} aria-pressed={draft.icons} onclick={() => draft.icons = !draft.icons}>Icons only</button>
    </div>
    {#each draft.order as id, index (id)}
      <div class="item">
        <button class="check" role="checkbox" aria-label={name(id)} aria-checked={enabled(id)}
          onclick={() => draft.hidden = enabled(id) ? [...draft.hidden, id] : draft.hidden.filter(tool => tool !== id)}>
          <svg width="17" height="17" viewBox="0 0 18 18" aria-hidden="true">
            <rect x="1" y="1" width="16" height="16" rx="4" stroke="currentColor" fill={enabled(id) ? 'currentColor' : 'none'}/>
            {#if enabled(id)}<path d="M5 9l3 3 5-6" fill="none" stroke="var(--bg)" stroke-width="1.8"/>{/if}
          </svg>
          {name(id)}{#if id === 'properties'}<span>STEP</span>{/if}
        </button>
        {#each [-1, 1] as direction}
          <button aria-label={'Move ' + name(id) + (direction < 0 ? ' up' : ' down')}
            disabled={!draft.order[index + direction]}
            onclick={() => draft.order = moveTool(draft.order, id, direction < 0 ? -1 : 1)}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d={direction < 0 ? 'M3 10l5-5 5 5' : 'M3 6l5 5 5-5'} stroke="currentColor" stroke-width="1.6" fill="none"/>
            </svg>
          </button>
        {/each}
      </div>
    {/each}
    <p>Hidden tools stay in Commands. {saved ? 'Settings are local to this browser.' : 'Storage unavailable. Changes last until reload.'}</p>
  </div>
  <div class="buttons">
    <button onclick={() => draft = defaults()}>Reset defaults</button>
    <button onclick={() => modal.close()}>Cancel</button>
    <button class="primary" onclick={() => { apply($state.snapshot(draft)); modal.close() }}>Apply</button>
  </div>
</dialog>

<style>
  dialog { color: var(--fg); background: var(--bg); width: min(416px, 96vw); padding: 0; border: 1px solid var(--line); border-radius: 16px; max-height: 94dvh; box-shadow: 0 16px 70px #0003; }
  dialog[open] { display: flex; flex-direction: column; }
  dialog::backdrop { background: #0006; }
  .body { overflow: auto; padding: 4px 20px 0; }
  .heading, .dock, .item, .buttons, .toolbar { display: flex; align-items: center; }
  .heading, .toolbar { justify-content: space-between; }
  .heading { padding: 12px 12px 8px 20px; font-size: 19px; font-weight: 600; letter-spacing: -.5px; }
  .heading button { font-size: 22px; height: 36px; }
  .dock { gap: 6px; margin: 10px 0 6px; }
  .dock button, .toolbar button { border: 1px solid var(--line); }
  .dock button { flex: 1; }
  .toolbar { margin: 16px 0 8px; }
  .toolbar button { font-size: 12px; padding: 7px 10px; }
  .item { border-top: 1px solid var(--line); padding: 2px 0; }
  .check { flex: 1; justify-content: flex-start; padding-left: 4px; }
  .check svg { flex: none; }
  .check[aria-checked=false], p, .check span { color: var(--muted); }
  .check span { font: 11px monospace; }
  p { margin: 8px 0 14px; font-size: 12px; line-height: 1.45; }
  .buttons { padding: 12px; gap: 4px; border-top: 1px solid var(--line); }
  .buttons button:first-child { margin-right: auto; }
  @media (max-width: 375px), (max-height: 430px) {
    .body { padding-inline: 12px; }
    .buttons, .heading { padding: 6px 10px; }
    button { padding-inline: 7px; font-size: 13px; }
  }
</style>
