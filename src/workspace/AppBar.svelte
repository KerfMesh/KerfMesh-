<script lang="ts">
  import type { Navigation } from './navigation'
  let { navigation }: { navigation: Navigation } = $props()
</script>

<strong>
  <svg width="28" height="28" viewBox="0 0 30 30" fill="currentColor" role="img" aria-label="KerfMesh">
    <path d="M1 4h6v22H1zM10 13l9-9h9L17 15l11 11h-9l-9-9z" />
  </svg>
  <span aria-hidden="true">KerfMesh</span>
</strong>
<div class="switcher" role="group" aria-label="Applications">
  {#each navigation.apps as app (app.id)}
    <button data-app={app.id} aria-pressed={navigation.id === app.id}
      aria-label={app.mode.toUpperCase() + ' ' + app.name}
      onclick={() => navigation.show(app.id)}>
      {app.mode.toUpperCase()}<span>{app.name}</span>
    </button>
  {/each}
</div>

<style>
  .switcher {
    display: flex;
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 3px;
    margin-left: 16px;
    gap: 2px;
  }
  .switcher button { padding: 8px 14px; gap: 5px; font: 600 13px Arial; }
  .switcher button[aria-pressed=true] { background: var(--fg); color: var(--bg); }
  @media (max-width: 760px) {
    .switcher { margin-left: 4px; }
    .switcher button { padding: 10px; }
    .switcher span { display: none; }
  }
  @media (max-width: 530px) {
    strong span { display: none; }
    strong svg { display: block; width: 22px; }
  }
  @media (max-width: 355px) {
    strong { display: none; }
  }
</style>
