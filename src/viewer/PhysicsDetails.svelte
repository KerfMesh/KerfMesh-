<script lang="ts">
  import Quantity from '../sdk/ui/Quantity.svelte'
  import { principalInertia, standardGravity, validVector, type Vector3SI, type Tensor } from '../sdk'
  let { axisMomentKgM2, inertia, gravity = $bindable(), force }: {
    axisMomentKgM2?: number | null; inertia: Tensor | null; gravity: Vector3SI; force: Vector3SI | null
  } = $props()
  const principal=$derived(principalInertia(inertia))
  const entries = ['xx', 'yy', 'zz', 'xy', 'xz', 'yz'] as const

  function update(i: number, value: number) {
    const next = [...gravity] as [number, number, number]
    next[i] = value
    gravity = next
  }
</script>

<details>
  <summary>Inertia &amp; gravity</summary>
  <h4>Moment of inertia · kg·m²</h4>
  {#if inertia}
    {#if axisMomentKgM2}<p>About picked cylinder axis <b>{axisMomentKgM2.toExponential(4)} kg·m²</b></p>{/if}
    <div class="grid">
      {#each entries as key}
        <div title={String(inertia[key])}>I<sub>{key}</sub><b>{inertia[key].toExponential(4)}</b></div>
      {/each}
    </div>
    <p>About the center of mass, aligned with world axes. Off-diagonal values are signed matrix entries.</p>
    {#if principal}
      <h4>Principal moments · kg·m²</h4>
      {#each principal as result,i}
        <p>I{i+1} · <strong>{result.momentKgM2.toExponential(5)}</strong> · {result.direction?'XYZ '+result.direction.map(x=>+x.toFixed(5)).join(', '):'Repeated moment · axis not unique'}</p>
      {/each}
    {/if}
  {:else}
    <p>Requires density and a reliable solid inertia tensor for every included part.</p>
  {/if}
  <h4>Assembly gravity · m/s²</h4>
  <div class="grid">
    {#each ['X','Y','Z'] as axis, i}
      <div>{axis}
        <Quantity name={'Gravity '+axis} unit="m/s²" value={Number.isFinite(gravity[i]) ? gravity[i] : ''} edit={node=>update(i, node.valueAsNumber)}>
          <input type="text" role="spinbutton" inputmode="decimal" aria-label={'Gravity ' + axis} step="any"/>
        </Quantity>
      </div>
    {/each}
  </div>
  <div class="presets">
    <button onclick={() => gravity = standardGravity}>Earth · −Y</button>
    <button onclick={() => gravity = [0,0,-9.80665]}>Earth · −Z</button>
    <button onclick={() => gravity = [0,0,0]}>Zero</button>
  </div>
  {#if !validVector(gravity)}<p role="alert">Enter three finite values.</p>{/if}
  {#if force}<p>Force XYZ · N &nbsp; {force.map(n => +n.toPrecision(5)).join(', ')}</p>{/if}
  <p>Applying gravity changes the entire model. Mass and inertia stay the same.</p>
</details>

<style>
  details { margin: 12px 0; border-block: 1px solid var(--line); font-size: 13px; }
  summary { cursor: pointer; font-weight: 650; padding: 13px 0; }
  h4 { font-size: 13px; margin: 8px 0; }
  .grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 5px; }
  .grid div { background: var(--canvas); border-radius: 7px; padding: 8px; color: var(--muted); font-size: 12px; }
  b, input { display: block; margin-top: 3px; color: var(--fg); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  input { --km-input-height:calc(1lh + 14px); min-width: 0; width: 100%; padding: 6px 2px; border-radius: 5px; border: 1px solid var(--line);
    background: var(--bg); font-size: 14px; appearance: textfield; }
  input::-webkit-inner-spin-button { appearance: none; }
  .presets { display: flex; gap: 4px; margin-top: 4px; }
  button { padding: 9px 8px; font-size: 12px; }
  p { color: var(--muted); font-size: 12px; line-height: 1.45; overflow-wrap: anywhere; }
</style>
