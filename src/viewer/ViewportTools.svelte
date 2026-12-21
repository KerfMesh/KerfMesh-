<script lang="ts">
  import type { View } from '../sdk'
  import ToolGroup from '../workspace/ToolGroup.svelte'
  import { views, type viewerCommands } from './commands'
  let { commands, ready, cad }: { cad: boolean; commands: ReturnType<typeof viewerCommands>; ready: boolean } = $props()
</script>

<nav aria-label="Viewport tools">
  <ToolGroup scope={commands} slotName="history" />
  <i></i>
  <ToolGroup scope={commands} slotName="fit" />
  <select disabled={!ready} aria-label="Camera view" onchange={(e) => {
    commands.execute(`view.${e.currentTarget.value as View}`)
    e.currentTarget.value = ''
  }}>
    <option value="" disabled selected>Views</option>
    {#each Object.entries(views) as [value, label]}<option {value}>{label}</option>{/each}
  </select>
  <i></i>
  <ToolGroup scope={commands} slotName="inspect" />
  {#if cad}<ToolGroup scope={commands} slotName="cad" />{/if}
</nav>
