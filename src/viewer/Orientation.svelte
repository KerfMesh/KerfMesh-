<script lang="ts">
  import type { View, CubeFace } from '../sdk'
  let { faces, onview, grid = $bindable(), zoom }: {
    faces: CubeFace[]; onview: (face: View) => void; grid: boolean; zoom: (factor: number) => void
  } = $props()
  const axes = $derived(faces[0]?.axes ?? [])
</script>

<div class="orientation" role="group" aria-label="Model orientation">
  {#each faces as face (face.name)}
    <button class={face.name} style:transform={face.transform} aria-label={'View ' + face.name}
      onclick={() => onview(face.name)}>{face.name}</button>
  {/each}
</div>

<svg class="axes" viewBox="-50 -50 100 100" aria-hidden="true">
  {#each axes as axis, i}
    {#if Math.hypot(...axis) > 0.28}
      <line x1="0" y1="0" x2={31*axis[0]} y2={31*axis[1]} stroke="currentColor" stroke-width="1.6" />
      <circle cx={31*axis[0]} cy={31*axis[1]} r="2.6" fill="currentColor"/>
      <text x={44*axis[0]} y={44*axis[1]+4} text-anchor="middle" fill="currentColor">{'XYZ'[i]}</text>
    {/if}
  {/each}
  <circle r="4" fill="currentColor"/>
</svg>

{#snippet control(path: string)}
  <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7"
    stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path d={path}/></svg>
{/snippet}
<div class="camera-tools" role="group" aria-label="Camera controls">
  <button title="Isometric view" aria-label="Isometric view" onclick={() => onview('iso')}>
    {@render control('M3 11 12 3l9 8v10h-6v-7H9v7H3z')}
  </button>
  <button title="Zoom in" aria-label="Zoom in" onclick={() => zoom(1.25)}>{@render control('M4 12h16M12 4v16')}</button>
  <button title="Zoom out" aria-label="Zoom out" onclick={() => zoom(0.8)}>{@render control('M4 12h16')}</button>
  <button title="Toggle grid" aria-label="Toggle grid" aria-pressed={grid} onclick={() => grid = !grid}>
    {@render control('M4 4h16v16H4zM4 9.5h16M4 14.5h16M9.5 4v16M14.5 4v16')}
  </button>
</div>

<style>
  .orientation {
    --side: 46px;
    position: absolute;
    top: 45px;
    right: 48px;
    width: var(--side);
    height: var(--side);
    filter: drop-shadow(0 4px 4px #0002);
  }
  .orientation button {
    position: absolute; inset: 0; width: 100%; height: 100%; padding: 0;
    border: 1px solid #85888d; border-radius: 4px;
    font: 700 10px system-ui; text-transform: uppercase; letter-spacing: .4px;
    background: #dadce0; color: #282a2e; box-shadow: inset 0 0 0 1px #fff6;
  }
  button.top, button.bottom { background: #fafbfc; }
  button.right, button.left { background: #bcc0c5; }
  .orientation button:enabled:hover { background: #25272b; color: white; }
  .axes { position: absolute; left: 18px; bottom: 14px; width: 90px; font: bold 13px monospace; pointer-events: none; }
  .camera-tools {
    position: absolute; display: grid; right: 22px; top: 50%; transform: translateY(-50%);
    padding: 4px; gap: 2px; border: 1px solid var(--line); border-radius: 13px;
    background: var(--bg); box-shadow: var(--float);
  }
  .camera-tools button { padding: 10px; color: var(--muted); }
  .camera-tools button:hover { color: var(--fg); }
  .camera-tools button[aria-pressed=true] { background: var(--canvas); color: var(--fg); }
  @container (max-width: 760px) {
    .orientation { --side: 36px; top: 84px; right: 23px; }
    .orientation button { font-size: 8px; }
    .axes { left: 6px; bottom: 8px; width: 66px; font-size: 16px; }
    .camera-tools { right: 10px; }
  }
  @container (max-width: 540px) or (max-height: 430px) {
    .camera-tools { top: auto; transform: none; bottom: 9px; padding: 1px; border-radius: 10px; }
    .camera-tools button:not(:last-child) { display: none; }
    :global(.inspecting) .camera-tools, :global(.inspecting) .axes { display: none; }
  }
  @container (max-height: 355px) or (max-width: 355px) {
    .axes, .camera-tools { display: none; }
  }
  @container (max-height: 365px) { .orientation { top: 65px; right: 14px; --side: 30px; } }
  @container (max-height: 300px) { .orientation { display: none; } }
</style>
