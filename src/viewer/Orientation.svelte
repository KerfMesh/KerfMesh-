<script lang="ts">
  import type { View, CubeFace } from '../sdk'

  let { faces, onview }: { faces: CubeFace[]; onview: (face: View) => void } = $props()
</script>

<div class="orientation" role="group" aria-label="Model orientation">
  {#each faces as face (face.name)}
    <button style:transform={face.transform} aria-label={'View ' + face.name}
      onclick={() => onview(face.name)}>{face.name}</button>
  {/each}
</div>

<style>
  .orientation {
    --side: 48px;
    position: absolute;
    top: 42px;
    right: 42px;
    width: var(--side);
    height: var(--side);
  }
  button {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 1px solid var(--muted);
    border-radius: 3px;
    font: bold 10px Arial, sans-serif;
    letter-spacing: 0.3px;
    text-transform: uppercase;
    background: var(--canvas);
  }
  .orientation button:enabled:hover { background: var(--fg); color: var(--bg); }
  @container (max-width: 600px) {
    .orientation { --side: 38px; top: 84px; right: 20px; }
    button { font-size: 8px; }
  }
  @container (max-height: 300px) { .orientation { display: none; } }
</style>
