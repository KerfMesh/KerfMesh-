<script lang="ts">
  import type { Reading } from '../sdk'
  let { result }: { result: Reading } = $props()
</script>

{#if result.outline}
  <svg class="dimension" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
    <path d={result.outline} fill="none" stroke="black" stroke-width="4" vector-effect="non-scaling-stroke" />
    <path d={result.outline} fill="none" stroke="white" stroke-width="2" stroke-dasharray="5 3" vector-effect="non-scaling-stroke" />
  </svg>
{/if}
{#if result.markers.length}
  <svg class="dimension" aria-hidden="true">
    {#if result.mm !== undefined}
      {#each result.guides ?? [] as start, i}
        <line x1={start.x*100 + '%'} y1={start.y*100 + '%'}
          x2={result.markers[i].x*100 + '%'} y2={result.markers[i].y*100 + '%'}
          stroke="var(--fg)" stroke-width="2" stroke-dasharray="3 3" />
      {/each}
      {#each [5, 2] as stroke}
        <line x1={result.markers[0].x*100 + '%'} y1={result.markers[0].y*100 + '%'} x2={result.markers[1].x*100 + '%'} y2={result.markers[1].y*100 + '%'}
          stroke-width={stroke} stroke={stroke === 5 ? 'white' : 'black'} />
      {/each}
    {/if}
    {#each result.markers as point}
      <circle cx={point.x*100 + '%'} cy={point.y*100 + '%'} r="5" stroke="white" stroke-width="2" fill="black" />
    {/each}
  </svg>
{/if}
