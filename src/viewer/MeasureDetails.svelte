<script lang="ts">
  import type { Reading } from '../sdk'
  let { previewWarning, result, format, unit = $bindable(), digits = $bindable() }: {
    previewWarning?: string
    result: Reading; format: (mm: number) => string; unit: 'mm' | 'in'; digits: number
  } = $props()
  let factor = $derived(unit === 'mm' ? 1000 : 1000/25.4)
  function save() {
    const { labels, method, reference, extended, unavailable, mm, deltaMM, angle, features } = result
    const t = result.triangle
    const triangle = t && { foot:t.foot ? 'B' : 'A', baseMetres:t.base, facet:t.facet,
      perpendicularMM:mm, offsetMM:t.offsetMM, diagonalMM:t.diagonalMM }
    const record = { previewWarning, provenance: result.provenance, propertyKernel: result.single?.kernel, labels, method, reference, extended, unavailable, distanceMM:mm, deltaMM, triangle,
      comparison: result.comparison, angleDegrees:angle, featureUnits:'m, m²', features }
    const link = document.createElement('a')
    link.download = 'KerfMesh-measurement.json'
    link.href = URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href),1000)
  }
</script>

<details>
  <summary>
    {#if result.deltaMM}
      {#each result.deltaMM as d,i}<span>{'XYZ'[i]} {format(d)}</span>{/each}
    {:else}
      Feature properties
    {/if}
    <b>Details</b>
  </summary>
  <div class="fields">
    <div class="options">
      <select aria-label="Display units" bind:value={unit}>
        <option>mm</option><option>in</option>
      </select>
      <select aria-label="Decimal places" bind:value={digits}>
        {#each [1,2,3,4,5] as d}<option value={d}>{d} decimals</option>{/each}
      </select>
      <button onclick={save}>Save JSON</button>
    </div>
    {#if result.comparison}
      <p>Minimum distance uses the bounded faces. Reference values use centers, infinite axes or planes. Angles are unsigned, from 0° to 90°.</p>
      {#if result.comparison.reference === 'axes' && result.comparison.spacingM === undefined}
        <p>Axes are too close to parallel for reliable spacing.</p>
      {/if}
    {/if}
    {#if result.triangle?.facet}
      <p>The base is the part anchor projected onto the plane of the nearest qualifying facet.</p>
    {:else if result.triangle && result.method === 'common'}
      <p>The base uses the edge anchor farther from its perpendicular foot.</p>
    {/if}
    {#if result.deltaMM}<p>Signed X, Y, Z from endpoint A to B in {unit}</p>{/if}
    {#each result.features ?? [] as f,i}
      <b>{i ? 'B' : 'A'} · {result.labels?.[i]}</b>
      {#if f.surface}
        {#if f.surface.kind === 'plane'}<div>Plane</div>
        {:else}
          <div>{f.surface.kind === 'sphere' ? 'Sphere' : 'Cylinder'} · Ø {format(f.surface.radiusM * 2000)} {unit} · R {format(f.surface.radiusM * 1000)} {unit}</div>
        {/if}
      {/if}
      {#if f.length}<div>Edge length {format(f.length*1000)} {unit}</div>{/if}
      {#if f.area}<div>{f.cadFace ? "CAD face area" : "Retained area"} {(f.area*factor*factor).toFixed(digits)} {unit}²</div>{/if}
      {#if f.radius}
        <div>Diameter {format(f.radius*2000)} · Radius {format(f.radius*1000)} {unit}</div>
        <div>Max radial error {format((f.residual ?? 0)*1000)} {unit}</div>
      {/if}
      <div>Anchor ({f.anchor.map(n => format(n*1000)).join(', ')}) {unit}</div>
    {/each}
    {#if result.single?.kernel}
      <p>{result.single.kernel} · Native face property. Sections do not trim CAD area.</p>
    {:else if result.provenance?.source === 'brep'}
      <p>{result.provenance.kernel} · Kernel tolerance {result.provenance.toleranceMetres} m</p>
    {:else}
      <p>Mesh accuracy depends on the triangles in the model. More decimal places only change the display.</p>
      <p>⊥ to A projects B’s anchor onto A. A tree pick uses the surface nearest the part’s box centre.</p>
    {/if}
  </div>
</details>

<style>
  details { font-size: 12px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  summary { padding: 8px 4px; display: flex; align-items: center; gap: 7px; flex-wrap: wrap; cursor: pointer; }
  summary b { margin-left: auto; }
  summary b::after { content: ' +'; }
  details[open] summary b::after { content: ' −'; }
  .fields { padding: 0 5px 6px; line-height: 1.55; max-height: min(220px, 35cqh); overflow: auto; }
  .fields b { display: block; margin-top: 5px; }
  .options { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 3px; }
  button, select { font-size: 12px; border: 1px solid var(--line); }
  p { color: var(--muted); margin: 4px 0; }
  @container (max-height: 355px) { summary { padding-block: 4px; } .fields { max-height: 25cqh; } }
</style>
