<script lang="ts">
  import CollisionMonitor from './CollisionMonitor.svelte'
  import ClearancePanel from './ClearancePanel.svelte'
  import DriveReport from './DriveReport.svelte'
  import {motionPlayback} from './motion-playback.svelte'
  import { AssemblyPreview } from './assembly-preview.svelte'
  import { onDestroy, untrack } from 'svelte'
  import { centeredFrame, jointPoses, driveLinks, maxFollowers, type MotionStudy, type Renderer, type Part, type JointGuide, type XYZ, type BRepSession } from '../sdk'
  let { studio,initial, model, inferDriver, parts, viewer, finish, project, active, saved, example }: {
    studio?:import('../sdk/studio').Studio; model?: BRepSession; inferDriver:boolean; initial: MotionStudy; parts: Part[]; viewer: Renderer; active: boolean; saved: boolean
    example?: () => void
    finish: (action: 'apply' | 'cancel' | 'remove', study?: MotionStudy) => void
    project: (guides: JointGuide[]) => void
  } = $props()
  const start = untrack(() => initial)
  const ids = $derived(new Set(parts.map(p => p.id)))
  const degrees = 180 / Math.PI
  let driver = $state(start.frame.partId)
  let kind = $state(start.kind)
  let axis = $state(start.frame.reference)
  const linked = untrack(()=>new AssemblyPreview(model,start,saved))
  let userAxis=false
  untrack(()=>void linked.select(linked.mode,inferDriver?undefined:driver,(id,preferred)=>{
    if(!ids.has(id))return
    driver=id
    if(!saved&&!userAxis&&preferred&&axis!=='Cylinder')axis=preferred
  }))
  function follow(id:string) {
    automatic=false; collision=undefined
    const mode=model&&(id==='auto'||id==='assembly')?id:undefined
    void linked.select(mode,driver)
    if(id&&!mode)addStage(id)
  }
  let value = $state<number | undefined>(+(start.kind === 'revolute' ? start.angleRad * degrees : start.distanceM * 1000).toPrecision(15))
  const original = driveLinks(start)
  const order = [start.frame.partId, ...original.map(edge => edge.partId)]
  type Stage = { partId: string; parent: number; input?: number; output?: number; reverse: boolean }
  let stages = $state<Stage[]>(original.map(({ partId, from, input, output, reverse }) =>
    ({ partId, parent: order.indexOf(from), input, output, reverse })))
  const participants = $derived([driver, ...stages.map(stage => stage.partId)])
  const unused = $derived(parts.filter(part => !participants.includes(part.id)))
  const names = $derived(new Map(parts.map(part => [part.id, part.name])))
  function addStage(partId: string) {
    pause()
    const input = stages.at(-1)?.output ?? 20
    stages.push({ partId, parent: stages.length, input, output: stages.length ? input : 40, reverse: true })
  }
  const angle = (radians: number) => +(radians * degrees).toFixed(4) + '°'
  const player=motionPlayback(n=>value=n), pause=player.reset, playing=$derived(player.playing)
  const play=()=>player.toggle(value??0,limit,viewer.backend==='CPU'?80:32,motor)
  const turn = $derived(kind === 'revolute')
  const limit = $derived(turn ? 360 : 100)
  const unit = $derived(turn ? '°' : ' mm')
  const frame = $derived(axis === 'Cylinder' || (driver === start.frame.partId && axis === start.frame.reference)
    ? start.frame : centeredFrame(driver, viewer.center!(driver), axis))
  const connections = $derived.by(() => {
    const links = stages.map(stage => ({
      partId: stage.partId, from: participants[stage.parent],
      originM: original.find(edge => edge.partId === stage.partId)?.originM ?? viewer.center!(stage.partId),
      input: stage.input ?? NaN, output: stage.output ?? NaN, reverse: stage.reverse,
    }))
    if (links.length !== 1) return links.length ? { links } : {}
    const { from, ...link } = links[0]
    return { link }
  })
  const preview = $derived.by(() => {
    const amount = value ?? NaN
    const study: MotionStudy = turn ? { kind: 'revolute', frame, angleRad: amount / degrees, ...connections } :
      { kind: 'prismatic', frame, distanceM: amount / 1000 }
    try {
      if(linked.mode)return linked.preview(study,ids)
      return { study, poses: jointPoses(study, ids), caption:undefined }
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Invalid motion' }
    }
  })
  const motor=$derived(linked.motor(preview.study))
  let automatic = $state(false)
  let checking = $state(false)
  let collision = $state.raw<[XYZ, XYZ]>()
  function toggleDetection() {
    if (checking) {
      automatic = false
      back()
    } else automatic = !automatic
  }
  let witness = $state.raw<[XYZ, XYZ]>()
  let inspection = $state.raw<MotionStudy>()
  function locate(ends?: [XYZ, XYZ], pose?: MotionStudy) {
    inspection = pose; witness = ends
  }
  function back() {
    if (witness) project([])
    locate(); checking = false
  }
  $effect(() => {
    const guides=linked.mode?(g:JointGuide[])=>project(g.slice(0,1)):project
    viewer.motion?.(inspection ? jointPoses(inspection, ids) : preview.poses ?? [], guides, checking ? witness : collision)
  })
  $effect(() => { if (!active) { pause(); back() } })
  onDestroy(()=>{pause(); linked.stop()})
</script>
<div class="motion" role="region" aria-label="Joint motion">
  {#if parts.length > 1 && !linked.mode}
    <button class="detection" type="button" role="switch" aria-label="Collision detection"
      aria-checked={automatic || checking} onclick={toggleDetection}>
      Collision detection
      <span aria-hidden="true">{automatic || checking ? 'On' : 'Off'}<i></i></span>
    </button>
    {#if automatic && active && !checking && preview.study}
      <CollisionMonitor {parts} study={preview.study} {playing} mark={ends => collision = ends} />
    {/if}
  {/if}
  {#if checking && preview.study}
    <ClearancePanel {parts} study={preview.study} {back} {locate} />
  {:else}
  <div class="head">
    <h2>Joint motion</h2>
    {#if example}<button class="example" onclick={example}>Try 3 gears</button>{/if}
    <button aria-label="Cancel motion" title="Restore rest pose" onclick={() => finish('cancel')}>×</button>
  </div>
  <div class="body" oninput={pause} onchange={pause}>
    <div class="modes">
      {#each ['revolute','prismatic'] as mode}
        <button aria-pressed={kind === mode} onclick={() => {
          if (kind === mode) return
          pause()
          kind = mode === 'revolute' ? 'revolute' : 'prismatic'
          value = 0
        }}>{mode === 'revolute' ? 'Rotate' : 'Slide'}</button>
      {/each}
    </div>
    {#if turn && stages.length && preview.poses}
      <div class="angles" role="group" aria-label="Shaft angles">
        {#each preview.poses as pose,i}
          <div title={names.get(pose.partId)}><small>{i ? 'FOLLOWER ' + i : 'DRIVER'}</small>{angle(pose.angleRad)}</div>
        {/each}
      </div>
    {/if}
    <div class="readout">
      <div><small>{turn ? 'ANGLE' : 'TRAVEL'}</small>
        <div class="number">
          <input aria-label={turn ? 'Angle in degrees' : 'Travel in mm'} type="number" min={-limit} max={limit}
            step="any" bind:value={value} />{unit}
        </div>
      </div>
      <button class="play" aria-label={playing ? 'Pause motion' : 'Play motion'} disabled={!preview.poses} onclick={play}>
        <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d={playing ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 2l13 8-13 8z'}/>
        </svg>
      </button>
    </div>
    <input type="range" aria-label="Joint position" min={-limit} max={limit} step="0.1"
      value={value ?? 0} oninput={e => value = e.currentTarget.valueAsNumber} />
    <div class="ticks"><span>−{limit}{unit}</span><button onclick={() => { pause(); value = 0 }}>Reset</button><span>+{limit}{unit}</span></div>
    {#if preview.caption}<p class="status" role="status">{preview.caption}</p>{/if}
    <div class="pair">
      <div>
        <small>DRIVER</small>
        <select aria-label="Driver part" value={driver} onchange={e => {
          driver = e.currentTarget.value
          void linked.select(linked.mode,driver)
          if (axis === 'Cylinder') axis = 'Z'
        }}>
          {#each parts as part,i}<option value={part.id} disabled={driver !== part.id && participants.includes(part.id)}>{i+1} · {part.name}</option>{/each}
        </select>
      </div>
      <div>
        <small>AXIS</small>
        <select aria-label="Joint axis" bind:value={axis} onchange={()=>userAxis=true}>
          {#if start.frame.reference === 'Cylinder' && driver === start.frame.partId}<option>Cylinder</option>{/if}
          <option>X</option><option>Y</option><option>Z</option>
        </select>
      </div>
    </div>
    {#if (turn || model) && parts.length > 1 && !stages.length}
      <small>{model?'MOVE':'FOLLOWER'}</small>
      <select aria-label={model?'Motion scope':'Follower part'} value={linked.mode??''} onchange={e=>follow(e.currentTarget.value)}>
        {#if model}<option value="auto">Auto · linked motion</option><option value="assembly">Whole assembly</option>{/if}
        <option value="">None · single part</option>
        {#if turn&&!linked.mode}{#each unused as part}<option value={part.id}>{model?"Manual ratio · ":""}{part.name}</option>{/each}{/if}
      </select>
    {/if}
    {#if turn && parts.length > 1}
      {#if model&&stages.length}<button class="add" onclick={()=>{ pause();stages=[];follow('auto') }}>Use automatic motion</button>{/if}
      {#each stages as stage,i}
        <div class="stage">
          <div class="response">
            <small>FOLLOWER {i+1}</small>
            {#if preview.poses?.[i+1]}
              <output aria-label={i ? 'Follower ' + (i+1) + ' angle' : 'Follower angle'}>{angle(preview.poses[i+1].angleRad)}</output>
            {/if}
          </div>
          <select aria-label={i ? 'Follower ' + (i+1) + ' part' : 'Follower part'} bind:value={stage.partId}>
            {#each parts as part}
              {#if part.id === stage.partId || !participants.includes(part.id)}<option value={part.id}>{part.name}</option>{/if}
            {/each}
          </select>
          {#if i}
            <small>DRIVEN BY</small>
            <select aria-label={'Follower ' + (i+1) + ' driven by'} bind:value={stage.parent}>
              {#each participants.slice(0,i+1) as id,index}
                <option value={index}>{index ? 'F' + index : 'Driver'} · {names.get(id)}</option>
              {/each}
            </select>
          {/if}
          <div class="ratio">
            <div><small>INPUT</small><input aria-label={i ? 'Follower ' + (i+1) + ' input' : 'Input ratio'} type="number" min="1" max="10000" bind:value={stage.input}/></div>
            <span>∶</span>
            <div><small>OUTPUT</small><input aria-label={i ? 'Follower ' + (i+1) + ' output' : 'Output ratio'} type="number" min="1" max="10000" bind:value={stage.output}/></div>
          </div>
          <div class="response">
            <button aria-pressed={stage.reverse} onclick={() => { pause(); stage.reverse = !stage.reverse }}>{stage.reverse ? 'Opposite' : 'Same direction'}</button>
            {#if i === stages.length-1}<button aria-label={'Remove follower ' + (i+1)} onclick={() => { pause(); stages.pop() }}>Remove</button>{/if}
          </div>
        </div>
      {/each}
      {#if stages.length && unused.length && stages.length < maxFollowers}
        <button class="add" onclick={() => addStage(unused[0].id)}>+ Add follower</button>
      {/if}
    {/if}
    {#if preview.error}<p role="alert">{preview.error}</p>{/if}
    {#if motor}<DriveReport {studio} {linked} {motor} {player}/>
    {:else if linked.mode}{#if preview.study}<p>Rigid positioning only. No load simulation.</p>{/if}
    {:else}<p>{axis === 'Cylinder' ? 'Driver uses the picked cylinder.' : 'World axis through the display bounds center.'}
      {turn && stages.length ? 'Parallel axes through each follower center. Ratio is input ÷ output.' : ''}
      Prescribed motion. Contact forces and loads are unchecked.</p>{/if}
    {#if saved}<button class="remove" onclick={() => finish('remove')}>Remove saved motion</button>{/if}
  </div>
  <div class="actions-motion">
    <button onclick={() => finish('cancel')}>Cancel</button>
    {#if parts.length > 1 && !linked.mode}<button class="check" disabled={!preview.study} onclick={() => { pause(); checking = true }}>Clearance</button>
    {/if}
    <button class="primary" disabled={!preview.study||linked.adjusting} onclick={() => finish('apply', preview.study)}>Apply motion</button>
  </div>
  {/if}
</div>
<style>
  .motion { display: flex; flex-direction: column; height: 100%; min-height: 0; grid-area: 1 / 1 / -1 / -1; }
  .detection { flex:none; display:flex; justify-content:space-between; align-items:center;
    width:100%; min-height:36px; margin-bottom:5px; padding:6px 9px;
    font:600 13px var(--font); background:#292c32; border:1px solid #494e56; border-radius:8px; }
  .detection:focus-visible { outline:2px solid white; outline-offset:2px; }
  .detection span { display:flex; align-items:center; gap:7px; font-size:12px; color:#cbd0d8; }
  .detection i { width:32px; height:18px; padding:3px; background:#626873; border-radius:12px; }
  .detection i::after { content:''; display:block; width:12px; height:12px; border-radius:50%; background:white; }
  .detection[aria-checked=true] i { background:white; }
  .detection[aria-checked=true] i::after { transform:translateX(14px); background:#181a1e; }
  .status { color: white; font-weight: 550; margin: 8px 0 0; }
  .head, .response, .readout, .ticks, .actions-motion, .number { display: flex; align-items: center; justify-content: space-between; gap: 5px; }
  h2 { margin: 0; font-size: 18px; letter-spacing: -.5px; }
  .head { flex-wrap: wrap; }
  .head .example, .add { font-size: 12px; border: 1px solid #656a74; padding: 7px; }
  .add { width: 100%; margin-block: 9px; }
  .stage { border-top: 1px solid var(--line); margin-top: 10px; padding-top: 8px; }
  .stage select { margin: 4px 0; }
  .angles { min-height: 44px; display: flex; gap: 5px; overflow-x: auto; margin: 5px 0; }
  .angles div { flex: 1; background: #30333a; border-radius: 7px; padding: 6px 8px; font: 600 15px var(--font); }
  .angles small { letter-spacing: .4px; white-space: nowrap; margin: 0 0 2px; font-size: 9px; color: #bbc0c9; }
  .head button { font-size: 20px; padding: 4px 10px; }
  .body { overflow-y: auto; overscroll-behavior: contain; padding: 2px 4px 4px 2px; }
  .modes, .ratio, .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin-block: 10px; }
  .modes { background: #111216; border-radius: 10px; padding: 3px; }
  .modes button { background: transparent; color: #b6bbc5; font-weight: 600; padding: 8px; }
  .modes button[aria-pressed=true] { background: #41454d; color: white; }
  .pair { grid-template-columns: minmax(0,1fr) 34%; }
  small { display: block; font: 600 10px var(--font); letter-spacing: 1.25px; margin: 4px 0 6px; }
  select, input[type=number] { width: 100%; min-width: 0; font-size: 14px; color: white;
    background: var(--canvas); border: 1px solid #41454d; border-radius: 8px; padding: 9px 6px; }
  .readout { margin-top: 14px; }
  .number { font-size: 20px; padding-right: 8px; color: #bdc2ca; }
  .number input { background: transparent; font: 550 27px var(--font); padding: 1px 4px; border-color: transparent; max-width: 125px; }
  .play { width: 40px; height: 40px; border-radius: 50%; background: white; color: #15161b; }
  .play:hover:enabled { background: #d2d5db; }
  input[type=range] { width: 100%; cursor: pointer; accent-color: white; margin: 9px 0 0; }
  .ticks { font-size: 12px; color: #b8bcc5; margin-bottom: 8px; }
  .ticks button, .remove { font-size: 12px; padding: 7px; }
  .ratio { grid-template-columns: minmax(0,1fr) 10px minmax(0,1fr); align-items: end; }
  .ratio span { align-self: end; padding-bottom: 9px; }
  .response { flex-wrap: wrap; }
  .response button { border: 1px solid var(--line); padding: 8px; }
  output { width: auto; font-size: 17px; color: white; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  p { font-size: 12px; line-height: 1.5; color: #bec2ca; }
  .actions-motion { padding: 9px 0 0; border-top: 1px solid var(--line); }
  .actions-motion button { font-size: 12px; padding: 9px 6px; white-space: nowrap; }
  .actions-motion { flex-shrink: 0; flex-wrap: wrap; }
  .actions-motion .check { background: #353840; border: 1px solid #555a62; }
  @media(max-width: 760px) and (min-height: 481px) {
    .head { flex-shrink: 0; }
    .body { display: grid; grid-auto-rows: max-content; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 12px; }
    .body > * { grid-column: 1 / -1; }
    .modes { grid-column: 1; align-self: center; margin: 3px 0; }
    .readout { grid-column: 2; grid-row: 1; margin: 2px 0; }
    .readout small { display: none; }
    .number input { font-size: 19px; }
    .play { width: 32px; height: 32px; }
    .pair { margin: 2px 0; }
    .actions-motion { padding-top: 3px; }
    .actions-motion button { padding-block: 7px; }
  }
</style>
