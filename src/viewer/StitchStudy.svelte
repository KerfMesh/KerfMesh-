<script lang="ts">
  import { onMount } from 'svelte'
  import type { DocumentSnapshot, Renderer, ViewerServices, ClipData } from '../sdk'
  import { createStitchScene, createPressTest, pressPhase, experiments, maxPresses, views, studyView,
    captureMargin, type Experiment, type Viewpoint } from '../sdk/stitch-study'
  import PressCases from './PressCases.svelte'
  let {doc,data,dark,createViewer,dismiss}:{
    doc:DocumentSnapshot;data:ClipData;dark:boolean;dismiss:()=>void
    createViewer:ViewerServices<HTMLCanvasElement,File>['createViewer']
  }=$props()
  let dialog:HTMLDialogElement, canvas:HTMLCanvasElement, tests:PressCases
  let scene:ReturnType<typeof createStitchScene>, surface:Renderer
  const initial=createPressTest()
  let test=$state.raw(initial), s=$state.raw(initial.state)
  let p=$derived(test.settings), thread=$derived(s.thread)
  let slow=$state(false)
  let running=$state(false), view=$state<Viewpoint>('Drive'), problem=$state('')
  let peakFeed=$state(0), chart=$state(''), goal=$state(0), cut=$state(true)
  let raf=0, last=0, fraction=0, seriesStep=0, history:number[]=[]
  let end=$derived(!!s.failure || s.completed===maxPresses)
  let label=$derived(s.phase===1?'Reloaded':s.phase===0?'Ready':pressPhase(s.phase))
  const mm=(m:number)=>(m*1000).toFixed(1)
  const force=(n:number)=>n.toFixed(2)+' N'
  const issue:Partial<Record<Experiment,string>>={
    cutA:'A parked · B driven',cutB:'B parked · A driven',locked:'No rotation or needle travel',
    jam:'A hit its travel limit at 6 mm',noGuide:'Insufficient force to open the loop'}
  function reason() {
    if(issue[s.mode])return issue[s.mode]
    if(s.failure==='Wheel stalled')return (s.drive.loadNm*1000).toFixed(1)+' mN·m load exceeds '+(p.torqueNm*1000)+' mN·m drive'
    if(s.mode==='snag') return 'Sliding drag kept the previous loop from closing'
    if(s.mode==='original') return '0.024 mm clearance at the seat · No friction grip'
    if(thread.slip) return force(thread.loadN)+' required · '+force(thread.gripN)+' grip'
    if(thread.empty) return mm(thread.paidM)+' mm paid out · Refill the reel'
    if(s.mode==='loose') return mm(thread.slackM)+' mm loose · 0.6 mm limit'
    if(s.mode==='skid') return force(s.feedLoadN)+' required · '+force(p.footMu*p.clampN)+' traction'
    if(s.mode==='low') return s.workMJ.toFixed(2)+' mJ needed · 2.56 mJ available'
    return captureMargin(p,s.pose.flex[0]).toFixed(3)+' mm pickup margin · Check alignment'
  }
  function pause() {
    running=false;cancelAnimationFrame(raf)
  }
  function fail(error:unknown) {
    pause()
    problem=error instanceof Error?error.message:'Study unavailable'
  }
  function draw() {
    const section=view==='Pickup' || (cut && view==='Needles')
    surface.presentClip!(scene.sample(s,p,section,view==='Seam'))
  }
  function frameView() {
    const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight)
    surface.restoreCamera?.(studyView(view,aspect,s.feedMM,s.pose.jaw))
  }
  function camera(next:Viewpoint) {
    view=next
    surface.sync(scene.hidden(view,s.mode),'',dark,0,true)
    draw()
    frameView()
  }
  function advance() {
    for(let i=0;i<60 && fraction>0;i++){
      const next=test.step()
      fraction-=next.drive.dt
      peakFeed=Math.max(peakFeed,next.feedLoadN)
      if(++seriesStep%3===0) history.push(next.thread.tensionN)
      if(next.failure || next.completed>=goal){pause();break}
    }
    if(view==='Pickup') followJaw(test.state.pose.jaw)
    s=test.state
    if(history.length>128) history=history.slice(-128)
    chart=history.map((y,i)=>(128-history.length+i)+','+(32-76*y).toFixed(2)).join(' ')
    draw()
    followSeam()
  }
  // Translate the orbit with the jaw while retaining pinch zoom and rotation.
  function followJaw(jaw:number[]) {
    const cam=surface.reviewCamera?.()
    if(!cam || jaw[1]===s.pose.jaw[1]) return
    for(let i=0;i<2;i++) {
      const shift=(jaw[i]-s.pose.jaw[i])*.001
      cam.eyeM[i]+=shift
      cam.targetM[i]+=shift
    }
    surface.restoreCamera?.(cam)
  }
  function followSeam() {
    if(view==='Seam' && s.phase>=.87) frameView()
    if(!running && !s.failure && ['Drive','Needles'].includes(view) && s.completed>=6) camera('Seam')
  }
  function tick(now:number) {
    if(!running) return
    const dt=now-last
    if(dt>=(surface.backend==='CPU'?30:15)){
      fraction+=Math.min(dt,120)*(slow ? .25 : 1)/1000
      last=now
      try {advance()} catch(e) {fail(e)}
    }
    if(running) raf=requestAnimationFrame(tick)
  }
  function play(until:number) {
    if(end || problem) return
    pause()
    goal=Math.min(maxPresses,until)
    running=true
    last=performance.now()
    raf=requestAnimationFrame(tick)
  }
  function reset(mode:Experiment=s.mode) {
    pause()
    test=createPressTest(mode)
    s=test.state
    goal=peakFeed=fraction=seriesStep=0
    history=[]
    chart=''
    camera(view)
  }
  function choose(mode:Experiment) {
    view=['cutA','cutB','locked','stall','jam','revised'].includes(mode)?'Drive':'Needles'
    cut=true
    reset(mode)
    play(6)
  }
  function options(info:boolean) {
    pause()
    tests.open(info)
  }
  function continuous() {
    if(running) return pause()
    if(end) reset()
    if(view==='Seam' && s.completed>=6) camera('Drive')
    play(goal>s.completed ? goal : s.completed+6)
  }
  onMount(()=>{
    dialog.showModal()
    if(document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const hide=()=>{if(document.hidden) pause()}
    document.addEventListener('visibilitychange',hide)
    try {
      scene=createStitchScene(doc.parts,data)
      surface=createViewer(canvas,()=>{})
      if(!surface.presentClip) throw Error('Animation unavailable')
      surface.load(scene.parts)
      surface.lightCloseup?.([0,0,-.005],.018)
      camera('Drive')
      if(!document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) play(6)
    } catch(e) {fail(e)}
    return ()=>{
      pause()
      document.removeEventListener('visibilitychange',hide)
      surface?.dispose()
    }
  })
</script>

<dialog aria-label="Stitch physics" bind:this={dialog} oncancel={dismiss}>
  <div class="top">
    <div class="title"><small>KERFMESH &nbsp; / &nbsp; PHYSICS</small><div>Stitching pen</div></div>
    <button class="speed" aria-label="Slow motion" aria-pressed={slow} onclick={()=>slow=!slow}>{slow?'¼× Slow':'1× Speed'}</button>
    <button onclick={()=>options(true)}>Estimates ⓘ</button>
    <button class="border" aria-label="Close physics" onclick={dismiss}>✕</button>
  </div>
  <div class="stage">
    <canvas bind:this={canvas} aria-label="Simulated needle and cloth"></canvas>
    <div class="views">
      {#each views as name}
        <button class={{active:name===view}} onclick={()=>camera(name)}>{name}</button>
      {/each}
    </div>
    {#if view==='Needles'}
      <button class="cut border" aria-pressed={cut} onclick={()=>{cut=!cut;draw()}}>{cut?'Full cloth':'Cutaway'}</button>
    {/if}
    <button aria-label="Choose test" class="caseName" onclick={()=>options(false)}>{experiments[s.mode]} ▾</button>
    <div class="zoom">
      <button aria-label="Enlarge" onclick={()=>surface.zoom?.(1.23)}>+</button>
      <button aria-label="Reduce" onclick={()=>surface.zoom?.(1/1.23)}>−</button>
    </div>
    {#if problem}<p role="alert">{problem}</p>{/if}
    <div class={['status',{failed:s.failure}]} role="status">
      <b>{s.failure || label}</b>
      {#if s.failure}<span>{reason()}</span>
      {:else}<span>Press {s.cycle+1} · {Math.round(s.phase*100)}%</span>
        {#if view==='Drive'}<span>Wheel {Math.round(s.phase*360)}° · {(s.drive.torqueNm*1000).toFixed(1)} mN·m</span>
        {:else if s.phase>0 && s.phase<.55}
          <span>Cloth {s.pose.flex.reduce((a,b)=>Math.abs(a)>Math.abs(b)?a:b)<0?'lift':'dip'} {Math.max(...s.pose.flex.map(Math.abs)).toFixed(2)} mm</span>
        {/if}
      {/if}
    </div>
  </div>
  <div class="panel">
    <div class="current"><div style:width={100*s.phase+'%'}></div></div>
    <div class="rack">
      <div class="metrics">
        <div><span>Stitches</span><b>{s.completed} <i>/ {maxPresses}</i></b></div>
        <div><span>Reloads</span><b>{s.reloads}</b></div>
        <div><span>Advance</span><b>{s.feedMM.toFixed(1)} <i>mm</i></b></div>
        <div><span>Paid out</span><b>{mm(thread.paidM)} <i>mm</i></b></div>
      </div>
      <div class="plot">
        <div><span>Tension</span><b>{force(thread.tensionN)}</b></div>
        <svg viewBox="0 0 128 34" preserveAspectRatio="none" aria-label="Recent thread tension">
          <path d="M0 32H128 M0 17H128 M0 2H128" stroke="var(--line)" stroke-dasharray="2 2"/>
          <polyline fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" points={chart}/>
        </svg>
        <div><span>Peak</span><b>{force(thread.peakN)}</b></div>
      </div>
      <div class="cases">
        <button class="border" onclick={()=>options(false)}>Test failures</button>
        {#if s.mode!=='revised'}<button onclick={()=>choose('revised')}>Try revised</button>
        {:else}<span>Wheel drive · Estimates</span>{/if}
      </div>
      <div class="controls">
        <button class="border" onclick={()=>reset()} aria-label="Reset">↺</button>
        <button class="border" disabled={running || end} onclick={()=>play(s.completed+1)}>Press once</button>
        <button class="primary" onclick={continuous}>{running?'Pause':end?'Restart':goal>s.completed?'Resume':'Run '+Math.min(6,maxPresses-s.completed)}</button>
      </div>
    </div>
  </div>
  <PressCases bind:this={tests} {choose} {peakFeed} {s} {p} />
</dialog>

<style>
  dialog {position:fixed;inset:0;margin:auto;width:100vw;height:100dvh;max-width:none;max-height:none;padding:0;
    background:var(--bg);color:var(--fg);border:0;overflow:hidden;font-variant-numeric:tabular-nums;--hot:#ed473a}
  dialog[open] {display:grid;grid-template-rows:auto minmax(0,1fr) auto}
  .top,.views,.controls,.metrics,.cases,.plot {display:flex;align-items:center;gap:8px}
  .top {padding:11px 18px;border-bottom:1px solid var(--line)}
  .title {flex:1;font-size:20px;font-weight:600;letter-spacing:-.45px}
  .title small {font-size:12px;letter-spacing:.55px;display:block;margin-bottom:3px}
  button {min-height:40px;font-size:14px;white-space:nowrap}
  .border,.zoom,.views,.caseName {border:1px solid var(--line)}
  .stage {position:relative;overflow:hidden;background:radial-gradient(ellipse at center,var(--bg),var(--canvas))}
  canvas {inset:0;touch-action:none}
  .views,.zoom,.cut,.caseName,.status {position:absolute;box-shadow:0 2px 10px #15171e0f}
  .views,.zoom {background:var(--bg);border-radius:11px;padding:3px}
  .views {left:50%;transform:translateX(-50%);top:12px;gap:2px}
  .views button {min-height:35px;padding:7px 12px}
  .zoom {right:14px;bottom:14px}
  .zoom button {font-size:22px;width:40px}
  .speed {background:var(--canvas)}
  .speed[aria-pressed=true] {background:var(--fg);color:var(--bg)}
  .cut {top:68px;right:14px}
  .caseName {top:68px;left:16px;min-width:105px}
  .status {bottom:15px;left:16px;border-radius:12px;padding:11px 15px;background:var(--bg);
    display:grid;gap:3px;max-width:calc(100% - 87px);pointer-events:none}
  .status b {font-size:16px}
  .status span,.cases span {font-size:13px;color:var(--muted)}
  .failed {border-left:4px solid var(--hot)}
  .current {height:3px;background:var(--line)}
  .current div {height:100%;background:var(--hot)}
  .rack {max-width:740px;margin:auto;padding:16px 18px max(16px,env(safe-area-inset-bottom));display:grid;gap:12px}
  .metrics,.plot,.cases {justify-content:space-between}
  .metrics div,.plot div {display:grid;gap:4px}
  .metrics span,.plot span {font-size:14px;color:var(--muted)}
  .metrics b {font-size:21px;letter-spacing:-.45px}
  i {border:0;height:auto;font-size:14px;color:var(--muted);font-style:normal;font-weight:400}
  .plot {padding:10px 14px;background:var(--canvas);border-radius:11px;gap:16px}
  .plot b {font-size:16px;white-space:nowrap}
  .plot svg {flex:1;min-width:0;height:36px;color:var(--hot)}
  .controls button {height:46px;font-size:16px;flex:1}
  .controls button:first-child {font-size:24px;flex:0 0 48px}
  @media(max-width:680px) {
    .top {padding:9px 12px;gap:3px}
    .title {font-size:17px}
    .title small {letter-spacing:0;font-size:10px;white-space:nowrap}
    .caseName {top:58px;left:10px}
    .cut {top:58px;right:10px}
    .views {top:8px}
    .views button {padding:7px clamp(3px,1.25vw,10px)}
    .rack {gap:9px;padding:11px 13px max(12px,env(safe-area-inset-bottom))}
    .metrics b {font-size:18px}
    .plot {padding:7px 10px}
    .zoom {right:9px}
    .status {left:10px;padding:10px 12px}
  }
  @media(max-width:378px) {
    .title small {display:none}
    .top button {padding:6px}
    .title {font-size:15px}
    .speed {font-size:12px}
    .metrics span,.cases span {font-size:12px}
    .cases span {max-width:125px}
    .controls button {padding:8px;font-size:14px}
    .views button {padding:4px 3px;font-size:12px}
  }
  @media(max-height:510px) and (min-width:610px) {
    dialog[open] {grid-template-columns:minmax(0,1fr) 315px;grid-template-rows:auto minmax(0,1fr)}
    .top {grid-column:1/-1;padding:5px 10px}
    .panel {overflow:auto;border-left:1px solid var(--line)}
    .title small {display:none}
    .rack {padding:9px;gap:9px}
    .metrics b {font-size:17px}
    .views button,.controls button {padding:5px}
    .controls button {font-size:14px}
    .caseName {top:64px;left:10px}
    .cases span {max-width:130px}
  }
</style>
