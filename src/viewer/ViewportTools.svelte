<script lang="ts">
  import type { View } from '../sdk'
  import ToolGroup from '../workspace/ToolGroup.svelte'
  import { views, type viewerCommands } from './commands'
  import type { Layout, Tool } from './layout'
  let { commands, ready, cad, layout, moving }: {
    moving: boolean; cad: boolean; commands: ReturnType<typeof viewerCommands>; ready: boolean; layout: Layout
  } = $props()
  const group = (id: Tool) => id === 'views' ? 'Camera' : commands.items.find(item => item.id === id)?.group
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
      {:else}
        <ToolGroup scope={commands} command={id} />
      {/if}
    {/each}
  </nav>
{/if}
