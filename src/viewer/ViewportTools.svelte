<script lang="ts">
  import type { View, DisplayMode } from '../sdk'
  import ToolGroup from '../workspace/ToolGroup.svelte'
  import { views, displayModes, type viewerCommands } from './commands'
  import type { Layout, Tool } from './layout'
  let { commands, ready, cad, layout, moving, display, preparing }: {
    display: DisplayMode; preparing: DisplayMode|undefined
    moving: boolean; cad: boolean; commands: ReturnType<typeof viewerCommands>; ready: boolean; layout: Layout
  } = $props()
  const group = (id: Tool) => id === 'views' ? 'Camera' : id === 'display' ? 'Display' : commands.items.find(item => item.id === id)?.group
  const visible = $derived(layout.order.filter(id => !layout.hidden.includes(id) &&
    (cad || id !== 'properties') && (!moving || group(id) === 'Camera' || id === 'motion')))
</script>

{#if visible.length}
  <nav aria-label="Viewport tools" class={{ icons: layout.icons }}>
    {#each visible as id, index (id)}
      {#if index && group(id) !== group(visible[index - 1])}<i></i>{/if}
      {#if id === 'views'}
        <select disabled={!ready} aria-label="Camera view" onchange={(e) => {
          commands.execute(`view.${e.currentTarget.value as View}`)
          e.currentTarget.value = ''
        }}>
          <option value="" disabled selected>Views</option>
          {#each Object.entries(views) as [value, label]}<option {value}>{label}</option>{/each}
        </select>
      {:else if id === 'display'}
        <div class="mode" title={'Display mode · '+displayModes[display].label}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" aria-hidden="true">
            {#if display==='shaded' || display==='edges'}
              <path d="M3 7 12 2 21 7 12 12Z" fill="currentColor" stroke="none"/>
              <path d="M3 7 12 12V22L3 17Z" fill="currentColor" opacity=".55" stroke="none"/>
            {:else if display!=='hlr'}
              <path d="M3 17 12 12 21 17M12 12V2" stroke-dasharray={display==='hlv'?'2 2':'none'}/>
            {/if}
            <path d="M3 7 12 2 21 7V17L12 22 3 17Z M3 7 12 12 21 7M12 12V22"/>
            {#if display==='edges'}<path d="M3 7 12 12 21 7M12 12V22" stroke="#202226" stroke-width="2"/>{/if}
          </svg>
          <span aria-hidden="true">{displayModes[display].label}</span>
          <svg width="10" height="7" viewBox="0 0 10 7" aria-hidden="true"><path d="m1 1 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
          <select aria-label="Display mode" aria-busy={!!preparing} disabled={!ready} value={preparing ?? display}
            onchange={(e) => {
              commands.execute(`display.${e.currentTarget.value as DisplayMode}`)
            }}>
            {#each Object.entries(displayModes) as [mode,info]}
              <option value={mode}>{info.label}</option>
            {/each}
          </select>
        </div>
      {:else}
        <ToolGroup scope={commands} command={id} />
      {/if}
    {/each}
  </nav>
{/if}

<style>
  .mode {
    position:relative; display:flex; gap:7px; align-items:center; height:38px;
    font-size:13px; font-weight:550; padding-inline:9px; color:#edeef2; border-radius:7px;
  }
  .mode:hover { background:#363940 }
  .mode:focus-within { outline:2px solid currentColor; outline-offset:-2px }
  .mode select { position:absolute; inset:0; width:100%; height:100%; opacity:0 }
  .icons .mode span { display:none }
  @container (max-width:990px) {
    .mode span { display:none }
    .mode { padding-inline:6px; gap:3px }
  }
</style>
