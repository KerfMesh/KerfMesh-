<script lang="ts">
  import { k3dArtwork } from '../brand'
  import type { Navigation } from './navigation'
  let { navigation }: { navigation: Navigation } = $props()
</script>

<strong>
  <svg width="35" height="32" viewBox="1 5 30 22" role="img" aria-label="KerfMesh">
    <title>KerfMesh K3D</title>
    {@html k3dArtwork}
  </svg>
  <span aria-hidden="true">KerfMesh</span>
</strong>
<div class="switcher" role="group" aria-label="Applications">
  {#each navigation.apps as app (app.id)}
    <button data-app={app.id} aria-pressed={navigation.id === app.id}
      aria-label={app.mode.toUpperCase() + ' ' + app.name}
      onclick={() => navigation.show(app.id)}>
      <svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-width="1.6" aria-hidden="true">
        <path d={app.mode === '3d' ? 'M12 2 22 7.5v9L12 22 2 16.5v-9zM2 7.5 12 13l10-5.5M12 13v9' : 'M3 3h18v18H3zM7 7h10v6h-5v4H7z'}/>
      </svg>
      {app.mode.toUpperCase()}<span>{app.name}</span>
    </button>
  {/each}
</div>
{#if navigation.studio}
  <button class="apps" aria-label="Apps and add-ins" title="Apps, Inputs and Library" onclick={()=>navigation.studio?.open('Apps')}>⠿ <span>Apps</span></button>
{/if}

<style>
  .apps { font-size:16px; padding:7px; gap:4px }
  .apps span {font-size:13px}
  @media(max-width:1000px){.apps span{display:none}}
  @media(max-width:600px){.apps{padding:3px}}
  strong { flex: none; font: 650 21px/1 system-ui,sans-serif; letter-spacing: -.95px; gap: 9px; }
  .switcher { display: flex; gap: 2px; background: #0d0e10; border: 1px solid #323438;
    border-radius: 10px; padding: 3px; margin-left: 22px; }
  .switcher button { min-height: 32px; padding: 6px 13px; gap: 4px; color: #afb1b6; background: transparent; font-size: 13px; font-weight: 550; }
  .switcher svg { margin-right: 4px; }
  .switcher button[aria-pressed=true] { background: linear-gradient(#3d4045,#303237); box-shadow: inset 0 1px #ffffff26,0 1px 4px #0006; color: white; }
  @media (max-width: 1100px) {
    .switcher { margin-left: 6px; }
    .switcher button { padding-inline: 9px; }
  }
  @media (max-width: 900px) {
    .switcher span { display: none; }
    .switcher button { padding-inline: 10px; }
  }
  @media (max-width: 640px) {
    strong span, .switcher svg { display: none; }
    strong svg { width: 28px; }
    .switcher { margin-left: 2px; }
    .switcher button { padding-inline: 7px; }
  }
  @media (max-width: 355px) {
    strong svg { width: 24px; }
    .switcher button { padding-inline: 5px; }
  }
</style>
