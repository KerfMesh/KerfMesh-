<script lang="ts">
  import { onDestroy,untrack } from 'svelte'
  import { CommandScope } from '../platform/commands'
  import CommandPalette from '../workspace/CommandPalette.svelte'
  import ToolGroup from '../workspace/ToolGroup.svelte'
  import ThemeButton from '../workspace/ThemeButton.svelte'
  import AppBar from '../workspace/AppBar.svelte'
  import type { Navigation } from '../workspace/navigation'
  import { format, pick, plate, spacing, type Hole } from './plate'
  import { home, zoom, viewport, type Point } from './view'
  import Plate from './Plate.svelte'

  let { navigation }: { navigation: Navigation } = $props()
  let holes = $state<Hole[]>([])
  let unit = $state<'mm' | 'in'>('mm')
  let dimensions = $state(true)
  let view = $state(home)
  const camera=$derived(viewport(view))
  let drag: (Point & { id: number }) | undefined
  let reading = $derived(holes.length === 2 ? spacing(holes[0], holes[1]) : undefined)
  const length = (value: number) => format(value, unit)
  const choose = (hole: Hole) => { holes = pick(holes, hole) }

  let inspector = $state(true)
  const studio=untrack(()=>navigation.studio)
  let history=[{unit:'mm' as 'mm'|'in',dimensions:true}],index=0,revision=0
  function restore(i:number){
    if(!history[i])return
    index=i;dimensions=history[i].dimensions;unit=history[i].unit;revision++
  }
  const inputs=studio?.bind({document:'plate',revision:()=>revision,
    fields:()=>[{id:'units',target:'plate',path:['Drawing','Plate','Display'],type:'choice',choices:['mm','in'],unit:'',label:'Drawing units'},
      {id:'dimensions',target:'plate',path:['Drawing','Plate','Display'],type:'boolean',unit:'',label:'Dimensions'}],
    read:id=>id==='units'?unit:dimensions,
    commit:v=>{
      history.splice(index+1,history.length,{unit:(v.units??unit) as 'mm'|'in',dimensions:Boolean(v.dimensions??dimensions)})
      restore(index+1)
    },undo:()=>restore(index-1),redo:()=>restore(index+1),locate:()=>document.querySelector<HTMLSelectElement>('[aria-label="Drawing units"]')?.focus()})
  function edit(v:Record<string,string|boolean>){
    if(inputs)inputs.apply(inputs.propose(v))
    else {if(v.units)unit=v.units as 'mm'|'in';if(v.dimensions!==undefined)dimensions=!!v.dimensions}
  }
  const active = () => navigation.active
  const commands = new CommandScope([
    ...(studio?(['Apps','Inputs','Library'] as const).map(id=>({id:('shell.'+id.toLowerCase()) as `shell.${string}`,group:'Workspace',label:id==='Apps'?'Apps and add-ins':id,run:()=>navigation.studio!.open(id)})):[]),
    { id: 'dimensions', label: 'Dimensions', group: 'Display', shortcut: 'Shift+D',
      pressed: () => dimensions, run: () => { edit({dimensions:!dimensions}) } },
    { id: 'inspector', label: 'Hole inspector', group: 'Panels', shortcut: 'Shift+P',
      pressed: () => inspector, run: () => { inspector = !inspector } },
    { id: 'clear', label: 'Clear selection', group: 'Inspect', keywords: 'holes centres',
      disabled: () => holes.length ? undefined : 'Select a hole', run: () => { holes = [] } },
    { id: 'reverse', label: 'Reverse hole order', group: 'Inspect', keywords: 'swap offsets',
      disabled: () => holes.length === 2 ? undefined : 'Select two holes',
      run: () => { holes = [holes[1], holes[0]] } },
    { id: 'out', label: 'Zoom out', group: 'View', tool: { slot: 'zoom', caption: '−' },
      disabled: () => view.scale <= 1 ? 'Already at fit' : undefined, run: () => { view = zoom(view, 0.8) } },
    { id: 'fit', label: 'Fit drawing', group: 'View', shortcut: 'Shift+F', tool: { slot: 'zoom', caption: 'Fit' },
      run: () => { view = home } },
    { id: 'in', label: 'Zoom in', group: 'View', tool: { slot: 'zoom', caption: '+' },
      disabled: () => view.scale >= 6 ? 'Maximum zoom' : undefined, run: () => { view = zoom(view, 1.25) } },
    { id: 'units', label: 'Switch units', group: 'Display', keywords: 'mm inches millimetres',
      run: () => { edit({units:unit === 'mm' ? 'in' : 'mm'}) } },
  ] as const, active)
  onDestroy(() => commands.dispose())

  function begin(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (!event.isPrimary || event.button !== 0 || view.scale === 1) return
    if (event.target instanceof Element && event.target.closest('button')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag = { id: event.pointerId, x: event.clientX - view.x, y: event.clientY - view.y }
  }
  function move(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return
    view = { ...view, x: event.clientX - drag.x, y: event.clientY - drag.y }
  }
  function wheel(event: WheelEvent & { currentTarget: HTMLElement }) {
    if (event.ctrlKey || !event.deltaY) return
    const box = event.currentTarget.getBoundingClientRect()
    view = zoom(view, event.deltaY < 0 ? 1.2 : 1 / 1.2, {
      x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2,
    })
  }
</script>

<svelte:window onkeydown={(event) => {
  if (navigation.active && event.key === 'Escape' && !document.querySelector('dialog[open]')) commands.execute('clear')
}} />
<main class={["drawing", { dark: navigation.theme.dark }]}>
  <header data-km-toolbar>
    <AppBar {navigation} />
    <div class="spacer"></div>
    <CommandPalette scope={commands} {active} title="2D Drawing" />
    <ThemeButton {navigation} />
    <button class="dims" aria-pressed={dimensions} onclick={() => commands.execute('dimensions')}>
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <path d="M2 3v14M18 3v14M3 10h14M7 6l-4 4 4 4m6-8 4 4-4 4"/>
      </svg>Dimensions
    </button>
    <select aria-label="Drawing units" value={unit} onchange={e=>edit({units:e.currentTarget.value})}>
      <option>mm</option><option>in</option>
    </select>
  </header>
  <div class={["work", { expanded: !inspector }]}>
    <div class={["sheet", { zoomed: view.scale > 1 }]} role="region" aria-label="Plate drawing"
      onpointerdown={begin} onpointermove={move} onlostpointercapture={() => drag = undefined}
      onwheel={wheel}>
      <div class="paper" style:transform={'translate(' + camera.x + 'px,' + camera.y + 'px) scale(' + camera.scale + ')'}>
        <Plate {holes} {dimensions} {unit} {choose} />
      </div>
    </div>
    {#if inspector}
    <div class="inspectors">
      <small>DRAWING &nbsp;/&nbsp; 01</small>
      <h2>Mounting plate</h2>
      <div class="caption">Select two hole centres</div>
      <div class="holes">
        {#each plate.holes as hole}
          <button aria-pressed={holes.some(h => h.id === hole.id)} aria-label={'Hole ' + hole.id}
            onclick={() => choose(hole)}>{hole.id}<span>Ø {length(hole.diameter)}</span></button>
        {/each}
      </div>
      <div class="reading2d" aria-live="polite">
        {#if reading}
          <small>{holes[0].id} → {holes[1].id} · CENTRE DISTANCE</small>
          <b>{length(reading.distance)} {unit}</b>
          <div>ΔX {length(reading.dx)} &nbsp; ΔY {length(reading.dy)} {unit}</div>
        {:else if holes.length}
          <small>HOLE {holes[0].id} · DIAMETER</small>
          <b>Ø {length(holes[0].diameter)} {unit}</b>
          <div>X {length(holes[0].x)} &nbsp; Y {length(holes[0].y)} {unit}</div>
        {:else}
          <small>PLATE SIZE · {unit.toUpperCase()}</small>
          <b>{length(plate.width)} × {length(plate.height)}</b>
          <div>Corner R {length(plate.radius)} {unit}</div>
        {/if}
      </div>
      <button class="clear" disabled={!holes.length} onclick={() => commands.execute('clear')}>Clear selection</button>
    </div>
    {:else}
      <button class="restore" onclick={() => commands.execute('inspector')}>Show inspector</button>
    {/if}
    <div class="zoom" role="group" aria-label="Drawing view">
      <ToolGroup scope={commands} slotName="zoom" />
    </div>
  </div>
  <footer>Sample · Front view <span>{unit}</span><div class="spacer"></div>
    <span class="hint">Zoom in to pan &nbsp; · &nbsp; Escape clears selection</span>
    {Math.round(view.scale * 100)}%
  </footer>
</main>

<style>
  .work { flex: 1; min-height: 0; display: grid; grid-template-columns: 280px 1fr; grid-template-rows: 1fr; }
  .sheet, .zoom { grid-area: 1 / 2; }
  .sheet {
    container-type: size;
    overflow: hidden;
    display: grid;
    place-items: center;
    touch-action: none;
    background: radial-gradient(var(--dot) 0.8px, transparent 1px) center / 18px 18px var(--canvas);
  }
  .sheet.zoomed { cursor: grab; }
  .sheet.zoomed:active { cursor: grabbing; }
  .paper { width: min(100cqw, 150cqh); aspect-ratio: 1.5; position: relative; user-select: none; }
  .zoom {
    place-self: end center; display: flex; padding: 3px; margin: 12px;
    z-index: 1; background: var(--bg); border: 1px solid var(--line); border-radius: 10px;
    box-shadow: 0 3px 15px #0001;
  }
  .zoom :global(button) { width: 42px; font-weight: 600; }
  .inspectors { padding: 24px 18px; border-right: 1px solid var(--line); overflow: auto; }
  h2 { margin: 8px 0 24px; font-size: 22px; }
  .caption { font-size: 14px; margin-bottom: 12px; }
  .holes { display: grid; gap: 5px; }
  .holes button { justify-content: space-between; padding-inline: 14px; font-weight: bold; }
  .holes span, .reading2d { font: 13px monospace; }
  .inspectors button, .dims, select { border: 1px solid var(--line); }
  .holes button[aria-pressed=true], .dims[aria-pressed=true] { color: var(--bg); background: var(--fg); }
  .reading2d { margin: 20px 0 12px; padding-top: 16px; border-top: 1px solid var(--line); }
  .reading2d small { letter-spacing: 1px; }
  .reading2d b { display: block; font: 600 23px Arial; letter-spacing: -0.7px; margin: 7px 0; }
  .clear { width: 100%; }
  @media (max-width: 760px) and (min-height: 481px) {
    .work { grid-template-columns: 1fr; grid-template-rows: 1fr auto; }
    .sheet, .zoom { grid-area: 1 / 1; }
    .inspectors { grid-area: 2 / 1; border: 0; border-top: 1px solid var(--line); padding: 12px; }
    .clear { position: absolute; right: 12px; bottom: 49px; width: auto; font-size: 12px; }
    .reading2d { margin: 12px 0 0; padding: 0; border: 0; }
    .reading2d b { font-size: 20px; }
  }
  @media (max-width: 760px), (max-height: 600px) {
    h2 { margin: 0 0 6px; font-size: 18px; }
    .inspectors > small, .holes span, .dims svg { display: none; }
    .holes { grid-template-columns: repeat(5, 1fr); }
    .holes button { justify-content: center; padding-inline: 5px; }
    .reading2d { font-size: 12px; }
    .zoom { margin: 4px; }
  }
  @media (max-width: 370px) {
    .dims { font-size: 12px; padding-inline: 5px; }
    .reading2d b { font-size: 18px; }
    .clear { padding-inline: 7px; font-size: 11px; }
  }
  @media (max-height: 480px) {
    .work { grid-template-columns: 235px 1fr; }
    .inspectors { padding: 10px; }
    .reading2d { margin: 9px 0; padding-top: 7px; }
    .reading2d b { font-size: 19px; }
    .zoom { place-self: end start; }
  }
  .work.expanded { grid-template-columns: 1fr; grid-template-rows: 1fr; }
  .expanded .sheet, .expanded .zoom, .restore { grid-area: 1 / 1; }
  .restore { place-self: start end; z-index: 1; margin: 8px; border: 1px solid var(--line); }
  @media (max-width: 400px) {
    .dims { font-size: 12px; padding-inline: 5px; }
    select { width: 55px; padding-inline: 5px 18px; }
  }
</style>
