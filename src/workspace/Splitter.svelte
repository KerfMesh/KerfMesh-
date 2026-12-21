<script lang="ts">
  let { horizontal, leading, min, max, value, name, resize }: {
    horizontal: boolean; leading: boolean; min: number; max: number; value: number
    name: string; resize: (value: number | undefined, commit: boolean) => void
  } = $props()
  let drag: { id: number; start: number; original: number; size?: number } | undefined
  const position = (e: PointerEvent) => horizontal ? e.clientY : e.clientX
  const adjust = (origin: number, delta: number) =>
    Math.min(max, Math.max(min, Math.round(origin + (leading ? delta : -delta))))

  function keys(e: KeyboardEvent) {
    const decrease = horizontal ? 'ArrowUp' : 'ArrowLeft'
    const increase = horizontal ? 'ArrowDown' : 'ArrowRight'
    if (e.key === 'Home') resize(min, true)
    else if (e.key === 'End') resize(max, true)
    else if (e.key === decrease || e.key === increase) resize(adjust(value, e.key === increase ? 12 : -12), true)
    else return
    e.preventDefault()
  }
</script>

<div class={["track", { horizontal }]}>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (adjustable ARIA window separator) -->
  <div role="separator" tabindex="0" aria-label={name} aria-orientation={horizontal ? 'horizontal' : 'vertical'}
    aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={value + ' px'}
    title="Drag or use arrow keys to resize. Double-click to reset."
    onkeydown={keys} ondblclick={() => resize(undefined, true)}
    onpointerdown={e => {
      if (drag || e.button !== 0 || !e.isPrimary) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, start: position(e), original: value }
    }}
    onpointermove={e => {
      if (drag?.id !== e.pointerId) return
      drag.size = adjust(drag.original, position(e) - drag.start)
      resize(drag.size, false)
    }}
    onlostpointercapture={e => {
      if (drag?.id !== e.pointerId) return
      if (drag.size !== undefined) resize(drag.size, true)
      drag = undefined
    }}></div>
</div>

<style>
  .track { position: relative; width: 0; z-index: 3; flex: none; }
  .horizontal { width: auto; height: 0; }
  [role=separator] { position: absolute; inset: 0 -7px; cursor: col-resize; touch-action: none; user-select: none; display: grid; place-items: center; }
  .horizontal [role=separator] { inset: -8px 0; cursor: row-resize; }
  [role=separator]::after { content: ''; width: 3px; height: 38px; border-radius: 3px; background: var(--muted); }
  .horizontal [role=separator]::after { width: 38px; height: 3px; }
  [role=separator]:is(:hover,:focus-visible,:active)::after { background: var(--fg); box-shadow: 0 0 0 1px var(--fg); }
  [role=separator]:focus-visible { outline: 1px solid var(--fg); outline-offset: -3px; }
</style>
