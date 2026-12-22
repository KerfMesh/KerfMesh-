<script lang="ts">
  import type { Navigation } from './navigation'
  let { navigation }: { navigation: Navigation } = $props()
</script>

<button class="theme" title="Switch theme" aria-label="Switch theme" aria-pressed={navigation.theme.dark}
  onclick={() => navigation.theme.toggle()}>
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {#if navigation.theme.dark}
      <circle cx="12" cy="12" r="4"/>
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>
    {:else}
      <path d="M20.8 15.2A9.3 9.3 0 0 1 8.8 3.1a9.3 9.3 0 1 0 12 12.1Z"/>
    {/if}
  </svg>
</button>
