<script lang="ts">
  import type { Navigation } from './navigation'
  let { navigation }: { navigation: Navigation } = $props()
</script>

<button class="theme" title="Switch theme" aria-label="Switch theme" aria-pressed={navigation.theme.dark}
  onclick={() => navigation.theme.toggle()}>
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.65" stroke-linecap="round" aria-hidden="true">
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 2v20M15 3v18M18 4v16M20 6v12"/>
  </svg>
</button>
