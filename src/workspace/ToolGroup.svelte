<script lang="ts" generics="Id extends string">
  import type { CommandScope } from '../platform/commands'
  let { scope, slotName, command }: { scope: CommandScope<Id>; slotName?: string; command?: Id } = $props()
</script>

{#each scope.items.filter(item => command ? item.id === command : item.tool && item.tool.slot === slotName) as item (item.id)}
  <button aria-label={item.label} aria-pressed={item.pressed?.()} class={{ active: item.pressed?.() }}
    title={item.disabled?.() ?? item.label + (item.shortcut ? ' · ' + item.shortcut : '')}
    disabled={!!item.disabled?.()} onclick={() => scope.execute(item.id)}>
    {#if item.tool?.icon}
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
        <path d={item.tool.icon} />
      </svg>
    {/if}
    {#if item.tool?.caption}<span>{item.tool.caption}</span>{/if}
  </button>
{/each}
