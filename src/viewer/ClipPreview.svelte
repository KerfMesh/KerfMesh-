<script lang="ts">
  import { onMount, tick as afterRender } from 'svelte'
  import { loadClipPlayer, type DocumentSnapshot, type Renderer, type ViewerServices, type ClipData } from '../sdk'
  import type { Inputs, Binding } from '../sdk/studio'
  import type { Navigation } from '../workspace/navigation'
  import { clipTime } from './clip-time'
  type Tools=Awaited<ReturnType<typeof loadClipPlayer>>
  let {doc, data, dark, createViewer, navigation, showcase}:{
    doc:DocumentSnapshot;data:ClipData;dark:boolean;navigation:Navigation;showcase:boolean
    createViewer:ViewerServices<HTMLCanvasElement, File>['createViewer']
  }=$props()
  let dialog:HTMLDialogElement, canvas:HTMLCanvasElement, slider:HTMLInputElement
  let which=$state(0), time=$state(0), playing=$state(false), ready=$state(false)
  let message=$state(''), backend=$state(''), detail=$state(false), repeating=$state(false)
  let clip=$derived(data.clips[which])
  let flexible=$derived(data.bindings.some(b=>b.deltas && !doc.hidden.has(b.id)))
  let surface:Renderer|undefined, player:ReturnType<Tools['createClipPlayer']>|undefined
  let tools:Tools, job:AbortController|undefined, binding:Binding, inputs:Inputs|undefined
  let frame=0, last=0, beforeDrag:number|undefined
  function stop() {
    cancelAnimationFrame(frame)
    playing=false
  }
  function dispose() {
    stop()
    job?.abort()
    surface?.dispose()
    surface=player=job=undefined
    ready=false
    beforeDrag=undefined
  }
  function close() {
    dispose()
    dialog.close()
  }
  function failed(e:unknown) {
    time=0
    message=e instanceof Error?e.message:'Unable to preview this animation.'
    dispose()
  }
  function pose(t:number) {
    time=Math.max(0,Math.min(clip.duration,t))
    if (!surface || !player) return
    try { surface.presentClip!(player.sample(which,time)) }
    catch(e) { failed(e) }
  }
  function focus(near:boolean) {
    if (!surface || !player) return
    try {
      const aspect=canvas.clientWidth / Math.max(1,canvas.clientHeight)
      const camera=tools.clipView(player.sample(which,time),doc.hidden,near,aspect)
      if (camera && surface.restoreCamera) surface.restoreCamera(camera)
      else surface.fit([0.25,0.15,1])
      detail=near && !!camera
    } catch(e) { failed(e) }
  }
  async function open() {
    if (!navigation.active || dialog.open) return
    message=''
    dialog.showModal()
    job=new AbortController()
    const {signal}=job
    try {
      tools=await loadClipPlayer()
      if (signal.aborted) return
      player=tools.createClipPlayer(doc.parts,data)
      surface=createViewer(canvas,()=>{})
      if (!surface.presentClip) throw Error('This renderer cannot preview animation.')
      backend=surface.backend
      const start=performance.now()
      if (surface.prepareMesh) {
        const staged=await surface.prepareMesh(player.parts,signal,()=>{})
        if (signal.aborted) return staged.dispose()
        staged.commit(start)
      } else surface.load(player.parts)
      surface.sync(doc.hidden,'',dark,0,true)
      ready=true
      pose(time)
      focus(detail)
    } catch(e) { if (!signal.aborted) failed(e) }
  }
  function tick(now:number) {
    if (!playing) return
    const elapsed=(now-last)/1000
    if (elapsed>= (backend==='CPU'?0.05:0.015)) {
      last=now
      const next=time+elapsed
      pose(repeating ? next%clip.duration : next)
      if (time>=clip.duration) stop()
    }
    if (playing) frame=requestAnimationFrame(tick)
  }
  function toggle() {
    if (playing) return stop()
    if (time>=clip.duration) pose(0)
    if (!ready) return
    playing=true
    last=performance.now()
    frame=requestAnimationFrame(tick)
  }
  function register() {
    binding=clipTime(clip,which,()=>beforeDrag??time,t=>{
      stop()
      beforeDrag=undefined
      pose(t)
    },async()=>{
      await open()
      await afterRender()
      if (ready && dialog.open) slider.focus()
    })
    inputs=navigation.studio?.bind(binding)
  }
  function seek(seconds:number) {
    const playhead=Math.max(0,Math.min(clip.duration,seconds))
    if (inputs) inputs.apply(inputs.proposeMeasured([{id:'playhead',unit:'s',value:playhead}]))
    else binding.commit({playhead})
  }
  function nextClip() {
    stop()
    which=(which+1)%data.clips.length
    beforeDrag=undefined
    register()
    pose(0)
    focus(detail)
  }
  function scrub() {
    stop()
    beforeDrag??=time
    pose(slider.valueAsNumber)
  }
  let study=$state(false)
  function testPress() {
    close()
    study=true
  }
  function back() {
    study=false
    void open()
  }
  async function firstOpen() {
    detail=repeating=showcase
    if (showcase && new URLSearchParams(location.search).get('study')!=='clip') return testPress()
    await open()
    if (showcase && ready && navigation.active && !document.hidden &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) toggle()
  }
  onMount(()=>{
    register()
    if (navigation.active) void firstOpen()
    const hide=()=>{if (document.hidden) stop()}
    document.addEventListener('visibilitychange',hide)
    return ()=>{document.removeEventListener('visibilitychange',hide);dispose()}
  })
  $effect(()=>{if (!navigation.active) { study=false; if(dialog.open) close() }})
</script>

<button class="launch" aria-label="Open animation" onclick={open}>
  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1v14l11-7Z"/></svg>
  Animation
</button>
<dialog bind:this={dialog} oncancel={close} onclose={()=>{if (!dialog.open) dispose()}} aria-label="Animation preview">
  <div class="heading">
    <div class="title">
      <small>{showcase?'ORIGINAL CLIP · NO PHYSICS':'KERFMESH / ANIMATION'}</small>
      <div title={clip.name}>{clip.name}</div>
    </div>
    {#if data.clips.length>1}
      <button aria-label="Next clip" onclick={nextClip} disabled={!ready}>{which+1} / {data.clips.length} →</button>
    {/if}
    {#if showcase}<button class="primary" onclick={testPress}>Physics</button>{/if}
    <button class="close"  aria-label="Close animation" onclick={close}>Close ✕</button>
  </div>
  <div class="stage">
    <canvas aria-label="Animated model" bind:this={canvas}></canvas>
    {#if message}<p role="alert">{message}</p>
    {:else if !ready}<p>Preparing animation…</p>
    {:else}
      <div class="views">
        <button class={{active:!detail}} aria-label="Full model" onclick={()=>focus(false)}>Full model</button>
        {#if flexible}<button class={{active:detail}} onclick={()=>focus(true)}>Detail</button>{/if}
      </div>
      <div class="zoom">
        <button aria-label="Zoom in" onclick={()=>surface?.zoom?.(1.28)}>+</button>
        <button aria-label="Zoom out" onclick={()=>surface?.zoom?.(1/1.28)}>−</button>
      </div>
      <span class="hint">Drag to orbit · Pinch or scroll to zoom</span>
      <span class="backend">{backend}</span>
    {/if}
  </div>
  <div class="transport">
    <div class="timeline">
      <input type="range" aria-label="Animation time" min="0" max={clip.duration} step="any" value={time}
        disabled={!ready} bind:this={slider} oninput={scrub} onchange={()=>seek(slider.valueAsNumber)} />
      <span>{time.toFixed(2)} / {clip.duration.toFixed(2)} s</span>
    </div>
    <div class="buttons">
      <button title="Restart" aria-label="Restart" disabled={!ready} onclick={()=>seek(0)}>↺</button>
      <button title="Back 1/30 s" aria-label="Step back" disabled={!ready} onclick={()=>seek(time-1/30)}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="currentColor" d="M2 2h2v14H2z M15 2v14L5 9z"/></svg></button>
      <button class="primary" aria-label={playing?'Pause':'Play'} disabled={!ready} onclick={toggle}>
        <svg width="13" height="14" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d={playing?'M2 1h4v14H2z M10 1h4v14h-4z':'M2 1v14l12-7Z'}/></svg>
        {playing?'Pause':'Play'}
      </button>
      <button title="Advance 1/30 s" aria-label="Step forward" disabled={!ready} onclick={()=>seek(time+1/30)}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path fill="currentColor" d="M14 2h2v14h-2z M3 2v14l10-7z"/></svg></button>
      <button class={{active:repeating}} aria-pressed={repeating} disabled={!ready} onclick={()=>repeating=!repeating}>Loop</button>
    </div>
  </div>
</dialog>

{#if study && navigation.active}
  {#await import('./StitchStudy.svelte') then module}
    <module.default {doc} {data} {dark} {createViewer} dismiss={back} />
  {:catch}
    <button class="launch" onclick={back}>Test unavailable · Return to animation</button>
  {/await}
{/if}

<style>
  .launch,.views,.zoom {position:absolute;background:var(--bg);box-shadow:0 3px 15px #0001;
    border:1px solid var(--line);border-radius:10px;display:flex;gap:3px}
  .launch {left:14px;top:82px;gap:8px;padding:12px 14px}
  dialog {position:fixed;inset:0;margin:auto;width:100vw;height:100dvh;max-width:none;max-height:none;
    border:0;padding:0;background:var(--bg);color:var(--fg);overflow:hidden}
  dialog[open] {display:grid;grid-template-rows:auto minmax(0,1fr) auto}
  .heading,.timeline,.buttons {display:flex;align-items:center;gap:12px}
  .heading {padding:14px 22px;border-bottom:1px solid var(--line)}
  .title {min-width:0;flex:1}
  .title small {font-size:11px}
  .title div {font-size:19px;letter-spacing:-.35px;font-weight:600;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .close {white-space:nowrap;border:1px solid var(--line)}
  .stage {position:relative;overflow:hidden;background:radial-gradient(ellipse at center,var(--bg),var(--canvas))}
  canvas {inset:0}
  .views {top:15px;left:16px;padding:3px}
  .zoom {bottom:40px;right:16px;flex-direction:column;padding:3px}
  .zoom button {font-size:21px;width:40px;height:40px}
  .hint,.backend {position:absolute;bottom:13px;color:var(--muted);font-size:12px;pointer-events:none}
  .hint {left:18px}
  .backend {right:18px;font:11px monospace}
  p {position:absolute;inset:38% 20px auto;text-align:center}
  .transport {border-top:1px solid var(--line);padding:12px 20px max(17px,env(safe-area-inset-bottom))}
  .timeline {max-width:840px;margin:0 auto 8px}
  .timeline input {width:100%;min-width:0;height:25px;margin:0}
  .timeline span {font:12px monospace;white-space:nowrap;color:var(--muted)}
  .buttons {justify-content:center;gap:6px}
  .buttons button {min-width:42px;min-height:42px}
  .buttons button:first-child {font-size:22px;padding:5px}
  .buttons .primary {min-width:104px}
  @media(max-width:580px),(max-height:520px) {
    .heading,.transport {padding:10px 12px}
    .title div {font-size:16px}
    .title small {font-size:10px}
    .views {top:9px;left:9px}
    .buttons {gap:2px}
    .buttons button {padding:7px}
    .buttons .primary {min-width:84px}
    .timeline {margin-bottom:4px}
    .hint {font-size:11px;left:12px}
  }
  @media(max-height:520px) {
    .transport {display:flex;gap:10px;align-items:center}
    .timeline {flex:1;margin:0;min-width:0}
    .hint,.title small {display:none}
  }
</style>
