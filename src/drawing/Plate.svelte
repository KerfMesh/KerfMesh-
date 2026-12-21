<script lang="ts">
  import { plate, format, type Hole } from './plate'
  let { holes, dimensions, unit, choose }: {
    holes: Hole[]; dimensions: boolean; unit: 'mm' | 'in'; choose: (hole: Hole) => void
  } = $props()
  const [a, b] = $derived(holes)
  const mm = (n: number) => n * 1000
  const x = (hole: Hole) => mm(hole.x)
  const y = (hole: Hole) => -mm(hole.y)
</script>

<svg viewBox="-120 -80 240 160" role="img" aria-label="Front view of a plate with five holes">
  <rect x={-mm(plate.width)/2} y={-mm(plate.height)/2} width={mm(plate.width)}
    height={mm(plate.height)} rx={mm(plate.radius)} fill="var(--bg)" />
  {#each plate.holes as h}
    <circle cx={x(h)} cy={y(h)} r={mm(h.diameter)/2} fill="var(--canvas)" />
    <path d={'M' + (x(h)-9) + ' ' + y(h) + 'h18M' + x(h) + ' ' + (y(h)-9) + 'v18'} class="fine" />
    <text x={x(h)+10} y={y(h)-7}>{h.id}</text>
  {/each}
  {#if dimensions}
    <g class="fine">
      <path d="M-80 -43v-24M80 -43v-24M-80 -62h63M17 -62h63M-77 -64l-3 2 3 2M77 -64l3 2-3 2"/>
      <path d="M-73 -50h-26M-73 50h-26M-94 -50v33M-94 17v33M-96 -47l2-3 2 3M-96 47l2 3 2-3"/>
      <path d="M14 19.5L26 41h27M14 23v-3.5l3 1.5"/>
    </g>
    <text y="-60.5">{format(plate.width, unit)}</text>
    <text transform="rotate(-90)" y="-92.5">{format(plate.height, unit)}</text>
    <text x="39" y="39">Ø{format(plate.holes[4].diameter, unit)}</text>
  {/if}
  {#if holes.length === 2}
    {#if a.x !== b.x && a.y !== b.y}
      <path class="fine" d={'M' + (x(b) + Math.sign(x(a) - x(b)) * 4) + ' ' + y(a)
        + 'v' + Math.sign(y(b) - y(a)) * 4 + 'H' + x(b)} />
    {/if}
    <path d={'M' + x(a) + ' ' + y(a) + 'H' + x(b) + 'V' + y(b)} stroke-dasharray="2 1.5" class="fine"/>
    <line x1={x(a)} y1={y(a)} x2={x(b)} y2={y(b)} />
  {/if}
  {#each holes as h}
    <circle cx={x(h)} cy={y(h)} r={mm(h.diameter)/2 + 1.5} />
    <circle cx={x(h)} cy={y(h)} r="1.4" fill="currentColor" />
  {/each}
</svg>
{#each plate.holes as h}
  <button aria-label={'Centre ' + h.id} aria-pressed={holes.some(hole => hole.id === h.id)}
    style:left={(50 + x(h)/2.4) + '%'} style:top={(50 + y(h)/1.6) + '%'}
    title={'Hole ' + h.id + ' · Ø ' + format(h.diameter, unit) + ' ' + unit}
    onclick={() => choose(h)}></button>
{/each}

<style>
  svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 0.55; }
  text { font: 500 4.6px monospace; text-anchor: middle; stroke: none; fill: currentColor; }
  .fine { stroke-width: 0.28; }
  @container (max-width: 640px) or (max-height: 410px) {
    text { font-size: 6.7px; }
    .fine { stroke-width: 0.42; }
  }
  @container (max-width: 420px) {
    text { font-size: 7.4px; }
    .fine { stroke-width: 0.52; }
  }
  line { stroke-width: 0.8; }
  button {
    position: absolute; transform: translate(-50%, -50%); width: max(7%, 32px); aspect-ratio: 1;
    background: transparent; border-radius: 50%; padding: 0;
  }
  button:hover:enabled { background: color-mix(in srgb, currentColor 10%, transparent); }
</style>
