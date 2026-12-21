<script lang="ts">
  import type { Reading } from '../sdk'
  import { badges, corner, formatLength, type Point, type Unit } from './dimensions'
  let { result, unit, digits, tray }: { result: Reading; unit: Unit; digits: number; tray: number } = $props()
  let width = $state(0), height = $state(0)
  const pixel = (p: Point) => ({ x:p.x*width, y:p.y*height })
  let points = $derived(result.markers.map(pixel))
  let d = $derived.by(() => {
    const t = result.triangle, mm = result.mm
    if (!t || mm === undefined) return
    const foot = points[t.foot], source = points[1-t.foot], base = pixel(t.screen)
    const values = [mm,t.offsetMM,t.diagonalMM].map(n => formatLength(n,unit,digits)+' '+unit)
    return { foot, source, base, square: corner(foot,source,base,mm,t.offsetMM),
      labels: badges({width,height,tray},[foot,source,base],values) }
  })
</script>

{#if result.outline}
  <svg class="dimension" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
    <path d={result.outline} fill="none" stroke="black" stroke-width="1.2" vector-effect="non-scaling-stroke" />
    <path d={result.outline} fill="none" stroke="white" stroke-width="1.2" stroke-dasharray="5 3" vector-effect="non-scaling-stroke" />
  </svg>
{/if}
{#if result.markers.length}
  <div class="dimension" bind:clientWidth={width} bind:clientHeight={height} aria-hidden="true">
    <svg width="100%" height="100%">
      {#if result.mm !== undefined}
        {#if d}
          <g class="triangle">
            <polygon points="{d.foot.x},{d.foot.y} {d.source.x},{d.source.y} {d.base.x},{d.base.y}" fill="var(--fg)" fill-opacity="0.06" />
            {#each [true,false] as halo}
              <g class={{halo}} fill="none" stroke={halo ? 'var(--bg)' : 'var(--fg)'} stroke-width={halo ? 2.3 : 1.1}>
                {#each result.guides ?? [] as start, i}
                  <line x1={pixel(start).x} y1={pixel(start).y} x2={points[i].x} y2={points[i].y} stroke-dasharray="3 3" />
                {/each}
                <line x1={d.base.x} y1={d.base.y} x2={d.source.x} y2={d.source.y} stroke-dasharray="8 4" />
                {#if d.square}<polyline points={d.square} />{/if}
              </g>
            {/each}
            <circle cx={d.base.x} cy={d.base.y} r="3" fill="var(--bg)" stroke="var(--fg)" />
          </g>
        {/if}
        {#each [true,false] as halo}
          <line class={{halo}} x1={points[0].x} y1={points[0].y} x2={points[1].x} y2={points[1].y}
            stroke-width={halo ? 2.5 : 1.4} stroke={halo ? 'var(--bg)' : 'var(--fg)'} />
        {/each}
      {/if}
      {#each points as point}
        <circle cx={point.x} cy={point.y} r="3.5" stroke="var(--bg)" stroke-width="1.2" fill="var(--fg)" />
      {/each}
      {#each d?.labels ?? [] as badge}
        <g transform="translate({badge.x} {badge.y})">
          <rect x={-badge.width/2} y="-10" width={badge.width} height="20" rx="4" stroke="var(--fg)"
            stroke-width="0.7" fill={badge.primary ? 'var(--fg)' : 'var(--bg)'} />
          <text text-anchor="middle" y="4" fill={badge.primary ? 'var(--bg)' : 'var(--fg)'}>{badge.text}</text>
        </g>
      {/each}
    </svg>
  </div>
{/if}

<style>
  .halo { opacity: 0.7; }
  text { font: 12px Arial, sans-serif; font-variant-numeric: tabular-nums; }
</style>
