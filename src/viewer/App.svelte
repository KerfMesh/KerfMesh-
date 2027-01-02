<script lang="ts">
  import CapDetails from "./CapReport.svelte"
  import { propertiesBinding } from './registered'
  import { onMount, untrack } from 'svelte'
  import { penExample } from './pen-demo'
  import { viseFile, viseFiles } from './vise'
  import AssemblyProgress from './AssemblyProgress.svelte'
  import DimensionBook from './DimensionBook.svelte'
  import ReviewPanel from './ReviewPanel.svelte'
  import type { XYZ, ReviewView } from '../sdk'
  import ImportGuide from './ImportGuide.svelte'
  import CompanionDialog from './CompanionDialog.svelte'
  import { openDimensions, MissingCompanions, assemblyFixture, conveyorFiles, meshFormats, planImport, openProject, restoreProject, standardGravity, stepSample, DocumentSession, type ImportProgress, type PreparedMesh, type ViewerServices, type Renderer, type DisplayMode, type MeshDocument, type View, type CubeFace, type Section, type SectionFill, type CapReport, type ViewerSnap, type SavedDimension, type Reading, type BRepSession } from '../sdk'
  import { centeredFrame, driveLinks, gearProject, type JointFrame, type JointGuide, type MotionStudy } from '../sdk'
  import MotionPanel from './MotionPanel.svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import Splitter from '../workspace/Splitter.svelte'
  import LayoutDialog from './LayoutDialog.svelte'
  import { loadLayout, saveLayout, panelBounds, type Layout } from './layout'
  import AssemblyMass from './AssemblyMass.svelte'
  import CadPropertiesPanel from './CadPropertiesPanel.svelte'
  import SaveProject from './SaveProject.svelte'
  import StepPreview from './StepPreview.svelte'
  import CommandPalette from '../workspace/CommandPalette.svelte'
  import ToolGroup from '../workspace/ToolGroup.svelte'
  import { viewerCommands } from './commands'
  import Orientation from './Orientation.svelte'
  import VisibilityPanel from './VisibilityPanel.svelte'
  import PartTree from './PartTree.svelte'
  import ViewportTools from './ViewportTools.svelte'
  import MeasurePanel from './MeasurePanel.svelte'
  import Dimension from './Dimension.svelte'
  import ThemeButton from '../workspace/ThemeButton.svelte'
  import AppBar from '../workspace/AppBar.svelte'
  import type { Navigation } from '../workspace/navigation'
  let { navigation, services, bindConcept }: {
    bindConcept?:typeof import('./agent').bindConcept
    navigation: Navigation
    services: ViewerServices<HTMLCanvasElement, File>
  } = $props()
  const { createViewer, sample, read, openStep } = untrack(() => services)
  let layoutDialog: ReturnType<typeof LayoutDialog>
  let layout = $state.raw(loadLayout()), saved = $state(true)
  let width = $state(0), height = $state(0)
  const compact = new MediaQuery('(max-width: 760px) and (min-height: 481px)')
  const stacked = $derived(compact.current)
  const leading = $derived(stacked ? layout.stack === 'top' : layout.side === 'left')
  const bounds = $derived(panelBounds(layout, stacked, width, height))
  function applyLayout(next: Layout, commit = true) {
    layout = next
    if (commit) saved = saveLayout(next)
  }
  let mass = $state<ReturnType<typeof AssemblyMass>>(), properties: ReturnType<typeof CadPropertiesPanel>
  let model = $state.raw<BRepSession>()
  let saveDialog: ReturnType<typeof SaveProject>
  let source = $state.raw<File>(), showcase = $state(false)
  let sourceScale = $state(1), sourceColors = $state(true)
  let companions = $state.raw<File[]>([])
  let guide:ReturnType<typeof ImportGuide>
  let issue = $state.raw<{name:string;reason:string}>()
  function importFailure(name:string,reason:string) {
    issue={name,reason}
    error=name+' · '+reason
  }
  let companionDialog:ReturnType<typeof CompanionDialog>
  let stepDialog: ReturnType<typeof StepPreview>
  let previewWarning = $state<string>()
  let cad = $state(false), openingStep = $state(false)
  let canvas: HTMLCanvasElement, input: HTMLInputElement
  let viewer = $state.raw<Renderer>()!
  const initial = (): MeshDocument => ({ name: 'Drive assembly', parts: sample(), sample: true })
  const session = new DocumentSession(initial())
  let panel: ReturnType<typeof VisibilityPanel>
  let doc = $state.raw(session.current),
    id = $state(''),
    dark = $derived(navigation.theme.dark),
    lift = $state(0),
    demo = $derived(doc.sample)
  let dimensions: number[] = $state([]),
    error = $state(''),
    pending = $state.raw<{file:File;files:File[]}>(),
    geometryOnly = $state(false),
    busy = $state(false)
  let faces = $state.raw<CubeFace[]>([]),
    backend = $state(''),
    collapsed = $state(false),
    ready = $state(false)
  let progress=$state.raw<ImportProgress>()
  let streaming=$state(false), staged=$state(0)
  let reduced=$state(false), fast=$state(true)
  let grid = $state(true)
  let display = $state<DisplayMode>('shaded'), preparing = $state<DisplayMode>()
  let displayRequest = 0
  async function setDisplay(mode:DisplayMode) {
    if (!viewer?.setDisplayMode) return
    const request = ++displayRequest
    preparing = mode==='shaded' ? undefined : mode
    try {
      const applied = await viewer.setDisplayMode(mode)
      if (applied && request===displayRequest) display = mode
    } catch {
      if (request===displayRequest) error = 'Cannot prepare display mode. Try Shaded.'
    } finally {
      if (request===displayRequest) preparing = undefined
    }
  }
  let measuring = $state(false), cutting = $state(false)
  let snap = $state<ViewerSnap>('surface')
  let unit = $state<'mm' | 'in'>('mm'), digits = $state(2), tray = $state(0)
  let book=$state.raw<ReturnType<typeof DimensionBook>>()
  let repair=$state.raw<SavedDimension>()
  function resetPick(kind:ViewerSnap) {
    snap=kind
    viewer.measure(kind)
  }
  let projectRows=$state.raw<SavedDimension[]>([])
  let savedCount=$state(0)
  let result = $state.raw<Reading>({ markers: [] })
  let axis = $state<Section['axis']>('x'), percent = $state(50), flipped = $state(false)
  let offset = $state(0)
  let fill = $state<SectionFill>('hatch')
  let caps = $state.raw<CapReport>()
  let study = $state.raw<MotionStudy>()
  let preview = $state.raw<MotionStudy>()
  let inferDriver = $state(false)
  let guides = $state.raw<JointGuide[]>([])
  const visible = $derived(doc.parts.filter(part => !doc.hidden.has(part.id)))
  let reviewing=$state(false),reviewExample=$state(false)
  let gapReading=$state.raw<Reading>({markers:[]})
  function markGap(ends?:[XYZ,XYZ]) {
    gapReading={markers:[]}
    viewer?.gapWitness?.(ends,value=>gapReading=value)
  }
  function toggleReview() {
    if (!reviewing) {
      assemble()
      if (measuring) toggleMeasure()
      collapsed=false
    }
    reviewing=!reviewing
  }
  function restoreReview(view:ReviewView) {
    if (!viewer.restoreCamera) throw Error('Camera restore unavailable.')
    if (measuring) toggleMeasure()
    if (snap==='cad') snap='surface'
    id=''
    session.edit(doc,{type:'visibility',hidden:new Set(view.hidden)})
    sync()
    cutting=!!view.cut
    if (view.cut) {
      axis=view.cut.axis
      flipped=view.cut.flipped
      percent=view.cut.fraction*100
      fill=view.cut.fill
    }
    updateCut()
    viewer.restoreCamera(view.camera)
    return doc
  }
  function reviewSection() {
    if (!cutting) {
      axis='z'
      percent=50
      flipped=false
    }
    toggleCut()
  }
  async function tryReview() {
    const {file,files}=conveyorFiles()
    await open(file,1,'mesh',files)
    if (source===file) {
      reviewExample=true
      toggleReview()
    }
  }
  function finishMotion(action: 'apply' | 'cancel' | 'remove', value?: MotionStudy) {
    if (action !== 'cancel') study = value
    preview = undefined
    guides = []
    viewer.motion?.([])
    sync()
    fit()
  }
  function startMotion(frame?: JointFrame) {
    if (preview) return finishMotion('cancel')
    if (!viewer.motion || !viewer.center || !visible.length) return
    if (!frame && study && (doc.hidden.has(study.frame.partId) || driveLinks(study).some(edge => doc.hidden.has(edge.partId)))) {
      error = 'Show the hidden motion parts before previewing this study.'
      return
    }
    if (frame && doc.hidden.has(frame.partId)) {
      error = 'Show the part before previewing motion.'
      return
    }
    reviewing=false
    const target = id && !doc.hidden.has(id) ? id : visible[0].id
    inferDriver = ![frame,study,id].some(Boolean)
    const joint = frame ?? study?.frame ?? centeredFrame(target, viewer.center(target), demo ? 'Y' : 'Z')
    preview = !frame && study ? study : { kind: 'revolute', frame: joint, angleRad: 0 }
    error = ''
    collapsed = false
    if (cutting) toggleCut()
    if (measuring) toggleMeasure()
    assemble()
    id = ''
    sync()
  }
  function tryAssembly(triangles:100000|1000000) {
    const {file,files}=assemblyFixture(triangles)
    void open(file,1,'mesh',files)
  }
  function tryMaterials() {
    const {file,files} = conveyorFiles(true,true)
    void open(file,1,'mesh',files)
  }
  const available = () => navigation.active && ready && !busy && !pending
  const commands = viewerCommands({
    studio:untrack(()=>navigation.studio),available, document: () => doc, selected: () => id,
    reviewing:()=>reviewing,toggleReview,tryReview:()=>{void tryReview()},
    moving: () => !!preview, toggleMotion: () => startMotion(),
    measuring: () => measuring, cutting: () => cutting, expanded: () => !collapsed,
    toggleParts: () => { reviewing=false; collapsed = !collapsed }, toggleMeasure, toggleCut, fit,
    display:()=>display, setDisplay:mode=>{ void setDisplay(mode) },
    sourceColors:()=>sourceColors, toggleColors:()=>{ sourceColors = !sourceColors },
    formats:report=>{void guide.show(report)}, saveProject, tryAssembly, tryMaterials, tryConveyor: () => {
      const {file,files} = conveyorFiles(true)
      void open(file,1,'mesh',[],files)
    }, tryVise: () => { error = ''; geometryOnly = false; pending = viseFiles() },
    layout: () => layoutDialog.show(),
    manageVisibility: () => panel.open(),
    assemblyMass: () => mass?.show(),
    hasCad: () => !!model,
    properties: () => { if (model) properties.show(model, id, result.cadFaces) },
    history: type => { session.edit(doc, { type }) },
    visibility(action) {
      if (!session.edit(doc, { type: 'part', action, id })) return
      if (action !== 'isolate') id = ''
      sync()
      if (action !== 'hide') fit()
    },
  })
  function toggleVisibility(partId: string) {
    const hidden = new Set(doc.hidden)
    if (!hidden.delete(partId)) hidden.add(partId)
    session.edit(doc, { type: 'visibility', hidden })
  }
  function selectPart(partId: string) {
    if (measuring && snap === 'part') return viewer.measurePart(partId)
    id = id === partId ? '' : partId
    sync()
  }
  function chooseKind(kind: ViewerSnap) {
    snap = kind
    viewer.measure(kind, true)
  }
  function assemble() {
    if (!lift) return
    lift = 0
    sync()
    fit()
  }
  function toggleMeasure() {
    assemble()
    if (repair) book?.finishRepair(false,false)
    measuring = !measuring
    viewer.measure(measuring ? snap : null)
  }
  function updateCut() {
    offset = viewer.section(cutting ? { axis, fraction: percent / 100, flipped, fill } : null)
  }
  function toggleCut() {
    assemble()
    if (snap === 'cad') chooseKind('surface')
    cutting = !cutting
    updateCut()
  }
  function launchExample(example:string,params:URLSearchParams) {
    if (example === 'gears') void tryGears()
    if (example === 'review') void tryReview()
    if (example === 'assembly') tryAssembly(params.get('detail')==='high' ? 1000000 : 100000)
    if (example === 'materials') tryMaterials()
    if (example === 'stitching-pen') void open(undefined,1,'pen')
    if (example === 'gltf' || example === 'mtl') {
      const {file,files} = example === 'gltf' ? conveyorFiles(true) : viseFiles()
      void open(file,example === 'gltf' ? 1 : .001,'mesh',files)
    }
    if (example === 'vise') void open(viseFile(),0.001)
  }
  function startConcept(){
    const host=navigation.studio
    if(!host||!bindConcept)return
    host.bind(bindConcept(session,initial,()=>available()&&!preview&&!study&&!savedCount,(next,file)=>{
      viewer.load(next.parts)
      source=file;sourceScale=1;companions=[];projectRows=[];issue=undefined
    },host.changed))
    host.changed()
  }
  onMount(() => {
    session.subscribe(({ type, snapshot }) => {
      doc = snapshot
      if (type === 'part') return
      if (type === 'replace') resetView()
      if (doc.hidden.has(id)) id = ''
      sync()
      if (type !== 'replace') fit()
    })
    try {
      viewer = createViewer(canvas, (x) => {
        if (preview) return
        id = x
        sync()
      }, (next) => (faces = next), (value) => (result = value), (state) => (caps = state),active=>reduced=active)
      viewer.load(doc.parts)
      backend = viewer.backend
      ready = true
      startConcept();sync()
      const params = new URLSearchParams(location.search)
      const example = params.get('demo')
      if (!example && params.get('guide')==='formats') void guide.show()
      const style = params.get('display')
      if (!example && (style==='edges' || style==='wireframe' || style==='hlr' || style==='hlv')) void setDisplay(style)
      if (!example && params.get('section')==='cross') { fill='cross'; toggleCut() }
      if (example) launchExample(example,params)
    } catch {
      error = 'Cannot start the 3D viewport. Try a browser with WebGL 2 or Canvas 2D.'
    }
    return () => {
      selection++
      displayRequest++
      commands.dispose()
      session.dispose()
      viewer?.dispose()
    }
  })
  function sync() {
    viewer?.sync(doc.hidden, id, dark, lift, sourceColors)
    dimensions = viewer?.size(id) ?? []
  }
  $effect(() => {
    const mode = dark, colors = sourceColors
    untrack(() => viewer?.sync(doc.hidden, id, mode, lift, colors))
  })
  function fit(v?: View) {
    viewer?.fit(v)
  }
  function resetView() {
    repair=undefined
    reviewing=reviewExample=false
    displayRequest++
    display = 'shaded'
    preparing = undefined
    sourceColors = true
    snap = cad ? 'cad' : 'surface'
    cutting = flipped = false
    caps = undefined
    measuring = cad
    if (cad) viewer.measure('cad')
    axis = 'x'
    percent = 50
    id = ''
    lift = 0
    error = ''
  }
  function resume(v:NonNullable<import('../sdk').ProjectState['view']>){
    id=v.selected
    grid=v.grid;sourceColors=v.sourceColors;unit=v.unit;digits=v.digits
    cutting=!!v.cut
    if(v.cut){
      axis=v.cut.axis;percent=v.cut.fraction*100;flipped=v.cut.flipped;fill=v.cut.fill
      if(snap==='cad'){snap='surface';viewer.measure(snap)}
    }
    sync();updateCut();viewer.restoreCamera?.(v.camera)
    if(v.display!=='shaded')void setDisplay(v.display)
  }
  function snapshotProject(){
    if(!source||busy)return
    const inputs=model?.physics.snapshot()
    return {source,parts:doc.parts,rows:book?.snapshot()??[],companions,state:{
      view:viewer.reviewCamera?{camera:viewer.reviewCamera(),display,grid,unit,digits,sourceColors,selected:id,
        cut:cutting?{axis,fraction:percent/100,flipped,fill}:null}:undefined,
      motion:study,sourceName:source.name,scale:sourceScale,occurrenceIds:doc.parts.map(p=>p.id),
      hidden:[...doc.hidden],assignments:[...(inputs?.assignments??[])],gravityMps2:inputs?.gravityMps2??standardGravity}}
  }
  function saveProject(){if(navigation.studio?.requestSave)navigation.studio.requestSave(openSaveDialog);else openSaveDialog()}
  function openSaveDialog(){
    const d=snapshotProject()
    if(d)void saveDialog.show(d.source,d.state,doc.name,d.companions,d.parts,d.rows)
  }
  let selection = 0
  function tryGears() {
    if (!demo || busy) return
    if (preview) finishMotion('cancel')
    return open(undefined, 1, 'gears')
  }
  async function open(file?: File, scale = 1, kind: 'mesh' | 'step' | 'project' | 'gears' | 'pen' = 'mesh',
      files?:File[], sampleFiles?:File[]) {
    const startedAtMs=performance.now()
    selection++
    issue = undefined
    let step = kind === 'step'
    pending = undefined
    let prepared:PreparedMesh|undefined
    let latest:ImportProgress|undefined
    let frame=0
    let candidate: BRepSession | undefined
    let nextRows:SavedDimension[]=[]
    let nextStudy: MotionStudy | undefined
    let savedView:import('../sdk').ProjectState['view']
    let candidateFile = file
    openingStep = step
    progress=undefined
    streaming=false
    staged=0
    busy = true
    error = ''
    try {
      const loaded = await session.replace(async signal => {
        if (kind === 'pen') candidateFile = await penExample(signal)
        const archive = kind === 'gears' ? await gearProject() : kind === 'project' ? file : undefined
        const project = archive && await openProject(archive, signal)
        if (project) {
          nextStudy = project.state.motion
          savedView = project.state.view
          candidateFile = project.source
          files = project.companions.length ? project.companions : undefined
          scale = project.state.scale
          openingStep = step = project.cad
        }
        if (step) {
          if (!openStep) throw Error('Open STEP projects in the hosted Viewer')
          candidateFile ??= await stepSample(signal)
          candidate = await openStep(candidateFile, signal)
        }
        signal.throwIfAborted()
        if (!candidateFile) return initial()
        streaming=!candidate && /\.gl(tf|b)$/i.test(candidateFile.name)
        const parts = candidate ? [...candidate.parts] : await read(candidateFile, scale, signal, files,{
          navigation:backend==='CPU',
          progress:update=>{
            if (signal.aborted) return
            latest=update
            if (!frame) frame=requestAnimationFrame(()=>{
              frame=0
              if (!signal.aborted) progress=latest
            })
          },
        })
        if (project?.state.annotations) {
          const packet=new Blob([JSON.stringify(project.state.annotations)])
          nextRows=await openDimensions(parts,packet,signal)
        }
        const initialHidden = project && restoreProject(project.state, parts, candidate?.physics)
        signal.throwIfAborted()
        if (latest && !candidate && viewer.prepareMesh) {
          cancelAnimationFrame(frame)
          progress=latest
          prepared=await viewer.prepareMesh(parts,signal,n=>{staged=n})
        }
        return { name: archive?.name ?? file?.name ?? candidateFile.name, parts, initialHidden, sample: false }
      }, parts => {
        if (prepared) prepared.commit(startedAtMs)
        else viewer.load(parts, candidate,startedAtMs)
        projectRows=nextRows
        study = nextStudy
        showcase = kind === 'pen'
        source = candidateFile
        companions = files ?? []
        sourceScale = scale
        model = candidate
        navigation.studio?.bind(candidate ? propertiesBinding(candidate,crypto.randomUUID(),()=>mass?.show()) :
          {document:'mesh',fields:()=>[],read:()=>'',commit(){},revision:()=>0,undo(){},redo(){},locate(){}});navigation.studio?.changed()
        previewWarning = candidate?.previewWarning
        cad = !!candidate
        candidate = undefined
      })
      if(loaded&&doc.sample)startConcept()
      if(loaded&&savedView)resume(savedView)
      if (loaded && kind === 'gears') {
        viewer.fit([0.12, 0.65, 1])
        startMotion()
      }
    } catch (e) {
      if (e instanceof MissingCompanions && kind === 'mesh' && file) {
        companionDialog.show(file,scale,files ?? [],e.names,sampleFiles)
        return
      }
      const reason = e instanceof Error ? e.message : 'Cannot read model'
      importFailure(file?.name ?? candidateFile?.name ?? 'Sample',reason)
    } finally {
      cancelAnimationFrame(frame)
      prepared?.dispose()
      candidate?.dispose()
      busy = session.loading
      if (!busy) progress=undefined
    }
  }
  function cancel() { session.cancel(); busy = false; progress=undefined }
  const pendingFormat = $derived(pending && meshFormats.resolve(pending.file.name))
  async function choose() {
    const chosen = Array.from(input.files ?? [])
    input.value = ''
    if (!chosen.length) return
    const token = ++selection
    error = ''
    issue = undefined
    try {
      const plan = await planImport(chosen,!!openStep)
      if (token!==selection) return
      const {file,companions:files} = plan
      switch (plan.action) {
        case 'blocked': return importFailure(file.name,plan.reason)
        case 'project': return stepDialog.show(file,true)
        case 'step': return stepDialog.show(file,false,plan.schema)
        case 'units':
          geometryOnly = false
          pending = {file,files}
          return
        case 'mesh': return void open(file,1,'mesh',files)
      }
    } catch {
      if (token===selection) importFailure(chosen[0].name,'Cannot read this file. Save a local copy and try again.')
    }
  }
  const hasColors = $derived(doc.parts.some(p=>p.appearance))
  let selected = $derived(doc.parts.find((p) => p.id === id))
  const look = $derived(selected?.appearance)
  const surface = $derived(look?.surface)
  const objLook = $derived(source && meshFormats.resolve(source.name)?.extension === 'obj')
  let inspectCount = $derived(selected ? selected.positions.length / 9 :
    doc.parts.reduce((n, p) => n + (doc.hidden.has(p.id) ? 0 : p.positions.length / 9), 0))
  let triangles = $derived(doc.parts.reduce((n, p) => n + p.positions.length / 9, 0))
</script>

{#snippet icon(d: string)}
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path {d} /></svg>
{/snippet}
<svelte:window onkeydown={(e) => {
  if (!navigation.active || e.key !== 'Escape' || document.querySelector('dialog[open]')) return
  if (busy) cancel()
  else if (pending) pending = undefined
  else if (error) error = ''
  else if (preview) finishMotion('cancel')
  else if (repair) book?.finishRepair(false)
  else if (measuring) toggleMeasure()
  else if (cutting) toggleCut()
  else if (reviewing) toggleReview()
}} />
<main class={{ dark }}>
  <header data-km-toolbar inert={!!pending || busy}>
    <AppBar {navigation} />
    <div class="spacer"></div>
    <CommandPalette scope={commands} active={available} title="3D Viewer" />
    <button class="layout" aria-label="Workspace layout" aria-haspopup="dialog" title="Workspace layout · Shift+L"
      disabled={!ready || !!preview} onclick={() => commands.execute('layout')}>
      {@render icon('M3 4h18v16H3zM3 9h18M10 9v11')}<span>Layout</span>
    </button>
    {#if !demo}<button class="sample" aria-label="Sample" title="Return to sample" disabled={!ready || busy || !!preview} onclick={() => open()}>
      {@render icon('M3 11l9-8 9 8v10h-6v-7H9v7H3z')}<span>Sample</span></button>
    {:else if openStep}<button disabled={!ready || !!preview} title="Try STEP preview" onclick={() => stepDialog.show()}>STEP</button>{/if}
    <ThemeButton {navigation} />
    {#if !demo}
      <button class="save" disabled={!!preview} aria-label="Save project as" title="Save project as · Ctrl+S" onclick={() => commands.execute('save')}>
        {@render icon('M4 3h12l5 5v13H3V3h1ZM8 3v6h8V3M7 21v-8h10v8')}<span>Save as</span>
      </button>
    {/if}
    <!-- Extension filters can hide projects in mobile document providers. -->
    <input hidden multiple type="file" bind:this={input} onchange={choose} />
    <button class="primary" aria-label="Open file" title="Open a .km project, STEP, STL, GLB or OBJ and glTF with companion files" disabled={!ready || busy || !!preview} onclick={() => input.click()}
      >{@render icon('M3 19V5h7l2 3h9v11H3ZM12 17v-6m-3 3 3-3 3 3')}<span>Open file</span></button
    >
  </header>
  <section class={{ collapsed, right: !stacked && !leading, top: stacked && leading }}
    bind:clientWidth={width} bind:clientHeight={height} inert={!!pending || busy}>
    <aside style:width={!collapsed && !stacked ? bounds.value + 'px' : undefined}
      style:height={!collapsed && stacked ? bounds.value + 'px' : undefined}>
      {#if preview}
        <MotionPanel studio={navigation.studio} initial={preview} {inferDriver} model={model && model.parts.length > 1 ? model : undefined} parts={visible} {viewer} active={navigation.active} saved={!!study}
          example={demo && !study ? tryGears : undefined} finish={finishMotion} project={next => guides = next} />
      {:else if reviewing}
        <ReviewPanel {doc} {viewer} selected={id} example={reviewExample} warning={previewWarning}
          restore={restoreReview} section={cutting?{axis,offsetMM:offset,flipped,fraction:percent/100,fill}:undefined}
          visibility={hidden=>{session.edit(doc,{type:'visibility',hidden})}}
          toggleSection={reviewSection} mark={markGap} close={toggleReview} />
      {:else}
      <div class="row">
        <small>{@render icon('M3 6h6m-3 0v12h4M6 12h4M14 4h7v4h-7zM14 10h7v4h-7zM14 16h7v4h-7z')}Structure</small><span class="spacer"></span>
        {#if !collapsed && doc.parts.length>=2}
          <button class="review-entry" title="Inspection review · Shift+Q" onclick={()=>commands.execute('review')}>Review</button>
        {/if}
        <button
          aria-label="Toggle parts" aria-expanded={!collapsed}
          onclick={() => commands.execute('structure')}
          >{@render icon(collapsed ? 'M8 5l7 7-7 7' : 'M16 5l-7 7 7 7')}</button
        >
      </div>
      {#if !collapsed}
        <h2 title={doc.name}>
          <svg width="34" height="36" viewBox="0 0 34 36" fill="currentColor" aria-hidden="true">
            <path d="m17 1 16 8-16 8-16-8Z"/>
            <path d="m1 11 15 7.5V35L1 27Z" opacity=".72"/>
            <path d="m33 11-15 7.5V35l15-8Z" opacity=".43"/>
          </svg>
          <span>{doc.name}</span>
        </h2>
        {#key doc.parts}<PartTree {doc} {id} toggle={toggleVisibility} {icon}
          inspect={model ? partId => model && properties.show(model, partId) : undefined} partMode={measuring && snap === 'part'} select={selectPart} />{/key}
        <div class="actions">
          <ToolGroup scope={commands} slotName="parts" />
        </div>
        <div class="details" aria-label="Properties" role="region" aria-live="polite">
          <div class="summary">
            <small>{@render icon('M3 6h5m4 0h9M3 12h11m4 0h3M3 18h5m4 0h9M8 4h4v4H8zM14 10h4v4h-4zM8 16h4v4H8z')}Properties</small>
            <p>{selected?.name ?? 'Visible assembly'}</p>
            <div class="stat">Triangles <b>{inspectCount.toLocaleString('en-US')}</b></div>
          </div>
          <small>BOUNDS · MM</small>
          <div class="row">
            {#each dimensions as n, i}<div><small>{'XYZ'[i]}</small> {n.toFixed(2)}</div>{/each}
          </div>
        </div>
      {/if}
      {/if}
    </aside>
    {#if !collapsed && bounds.max > bounds.min}
      {#key stacked}
        <Splitter name="Resize Structure" horizontal={stacked} {leading} {...bounds}
          resize={(size, commit) => applyLayout({ ...layout, [stacked ? 'height' : 'width']: size }, commit)} />
      {/key}
    {/if}
    <article class={{ grid, demo, wireframe:display==='wireframe' || display==='hlr' || display==='hlv', inspecting: measuring || cutting }}>
      <canvas class={{ measuring }} aria-label="3D model viewport" bind:this={canvas}></canvas>
      {#if doc.parts[0]?.animation}
        {#key doc.generation}{#await import('./ClipPreview.svelte') then module}
          <module.default {doc} {showcase} {createViewer} {dark} {navigation} data={doc.parts[0].animation} />
        {:catch}<div role="alert">Unable to load animation tools.</div>{/await}{/key}
      {/if}
      {#if reduced}<span class="navigation-preview">Navigation preview</span>{/if}
      {#if previewWarning}<div class="preview-warning" role="alert">{previewWarning}</div>{/if}
      {#if preview}
        <svg class="joint-guides" aria-hidden="true">
          {#each guides as guide, i}
            {#if guide.witness}
              <g class="clearance-marker" fill="none" stroke-linecap="round">
                {#each ['#141519','white'] as color,j}
                  <g stroke={color} stroke-width={j ? 2 : 5}>
                    <line x1={guide.pivot[0]*100+'%'} y1={guide.pivot[1]*100+'%'} x2={guide.tip[0]*100+'%'} y2={guide.tip[1]*100+'%'}/>
                    {#each [guide.pivot,guide.tip] as point}
                      <circle cx={point[0]*100+'%'} cy={point[1]*100+'%'} r="10"/>
                      <circle cx={point[0]*100+'%'} cy={point[1]*100+'%'} r="1.5"/>
                    {/each}
                  </g>
                {/each}
              </g>
            {:else}
            <g stroke-linecap="round">
              <line x1={guide.pivot[0] * 100 + '%'} y1={guide.pivot[1] * 100 + '%'} x2={guide.tip[0] * 100 + '%'} y2={guide.tip[1] * 100 + '%'} stroke="#101114" stroke-width="4"/>
              <line x1={guide.pivot[0] * 100 + '%'} y1={guide.pivot[1] * 100 + '%'} x2={guide.tip[0] * 100 + '%'} y2={guide.tip[1] * 100 + '%'} stroke="white" stroke-width="2" stroke-dasharray={i ? '4 5' : 'none'}/>
              <circle cx={guide.pivot[0] * 100 + '%'} cy={guide.pivot[1] * 100 + '%'} r="5" stroke="#141519" stroke-width="2" fill="white"/>
              <circle cx={guide.tip[0] * 100 + '%'} cy={guide.tip[1] * 100 + '%'} r="4" stroke="white" stroke-width="2" fill="#141519"/>
            </g>
            {/if}
          {/each}
        </svg>
      {/if}
      {#if preparing}<div class="edge-status" role="status">Preparing edges…</div>{/if}
      {#if ready}
        {#key doc.generation}
          <DimensionBook {projectRows} {model} bind:repair {snap} {resetPick} {doc} {viewer} {result} {unit} {digits} {cutting} blocked={!!preview || !!lift || cutting || reviewing}
            tray={measuring?tray:0} bind:count={savedCount} bind:this={book} />
        {/key}
      {/if}
      <Dimension {result} {unit} {digits} {tray} />
      {#if reviewing && !cutting && !measuring}
        <Dimension result={gapReading} unit="mm" digits={3} {tray} />
      {/if}
      {#if ready}<Orientation {faces} bind:grid zoom={factor => viewer.zoom?.(factor)} onview={view => commands.execute(`view.${view}`)} />{/if}
      <ViewportTools {display} {preparing} moving={!!preview} {layout} {commands} {ready} {cad} />
      {#if measuring || cutting}
        <div class="inspect" bind:clientHeight={tray}>
          {#if measuring}
            <MeasurePanel {repair} {cutting} finish={use=>book?.finishRepair(use)} {savedCount} dimensions={add=>book?.open(add)} {previewWarning} bind:unit bind:digits {snap} {result} cad={cad && !cutting} select={method => viewer.measureMethod(method)} choose={chooseKind} clear={() => viewer.measure(snap)} />
          {/if}
          {#if cutting}
            <div class="toolrow cut">
              <select aria-label="Section axis" value={axis} onchange={(e) => {
                axis = e.currentTarget.value as Section['axis']
                percent = 50
                updateCut()
              }}>
                {#each ['x','y','z'] as key}<option value={key}>{key.toUpperCase()}</option>{/each}
              </select>
              <input aria-label="Section position" aria-valuetext={offset.toFixed(2) + ' mm'}
                type="range" min="0" max="100" step="0.1" value={percent}
                oninput={(e) => { percent = +e.currentTarget.value; updateCut() }} />
              <span>{offset.toFixed(2)} mm</span>
              <button aria-pressed={flipped} class={{ active: flipped }}
                onclick={() => { flipped = !flipped; updateCut() }}>Flip</button>
            </div>
            <CapDetails bind:fill {caps} {display} parts={doc.parts} {updateCut}/>
          {/if}
        </div>
      {:else if hasColors && !preview}
        <div class="appearance">
          <button aria-pressed={sourceColors} aria-label="Source colors" class={{active:sourceColors}}
            title="Toggle source colors, textures and transparency" onclick={() => commands.execute('source-colors')}>
            {@render icon('M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 2v20M12 8l4-4M12 14l7-7M12 20l9-9')}
            Source colors
          </button>
          {#if look}
            {#snippet swatch()}
            <span title={look.name + (look.map ? ' · Base color texture' : '')}>
              <i style:background={'#'+look.color.toString(16).padStart(6,'0')}></i>
              {look.name}{look.map ? ' · Texture' : ''}
            </span>
            {/snippet}
            {#if surface || objLook}
              <details class="finish-info">
                <summary>{@render swatch()}</summary>
                <div class="finish-values">
                  {#if objLook}
                    <strong>Wavefront material</strong>
                    <div>Diffuse <b>#{look.color.toString(16).padStart(6,'0').toUpperCase()}</b></div>
                    <div>Opacity <b>{Math.round((surface?.alpha ?? 1)*100)}%</b></div>
                    {#if look.map}
                      <div>Texture <b>{look.map.image.width} × {look.map.image.height} px</b></div>
                    {/if}
                  {:else if surface}
                    <strong>Source factors</strong>
                    <div>Metallic <b>{Math.round(surface.metallic*100)}%</b></div>
                    <div>Roughness <b>{Math.round(surface.roughness*100)}%</b></div>
                    {#if surface.alphaMode === 'MASK'}
                      <div>Alpha cutoff <b>{surface.cutoff}</b></div>
                    {:else if surface.alphaMode === 'BLEND'}
                      <div>Opacity <b>{Math.round(surface.alpha*100)}%</b></div>
                    {:else}
                      <div>Alpha mode <b>Opaque</b></div>
                    {/if}
                    {#if surface.map}<small>Metallic and roughness texture</small>{/if}
                  {/if}
                </div>
              </details>
            {:else}
              {@render swatch()}
            {/if}
          {/if}
        </div>
      {:else if demo && !preview && !reviewing}<label
          >{@render icon('M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5')}Explode <input
            type="range"
            min="0"
            max="1"
            step=".01"
            bind:value={lift}
            oninput={(e) => {
              lift = +e.currentTarget.value
              sync()
              fit()
            }}
          /><output>{Math.round(lift * 100)}%</output></label
        >{/if}
      {#if error}<div class="error" role="alert"><span>{error}</span>
        {#if issue && error===issue.name+' · '+issue.reason}<button onclick={()=>guide.show(true)}>Details</button>{/if}
        {#if ready}<button aria-label="Dismiss error" onclick={() => (error = '')}>×</button>{/if}</div>{/if}
    </article>
  </section>
  <ImportGuide reading={result} snapshot={snapshotProject} restore={file=>stepDialog.show(file,true)} {display} bind:this={guide} {backend} {fast} setFast={enabled=>{
    fast=enabled
    viewer.setNavigationPreview?.(enabled)
  }} stats={()=>viewer?.drawStats?.()} {doc} {source} scale={sourceScale} {companions} warning={previewWarning}
    omitted={model?.omittedParts ?? 0} {issue} step={!!openStep} choose={()=>input.click()} />
  <LayoutDialog {layout} {stacked} {commands} {saved} apply={applyLayout} bind:this={layoutDialog} />
  <VisibilityPanel {session} bind:this={panel} />
  <SaveProject bind:this={saveDialog} />
  <CadPropertiesPanel motion={startMotion} {saveProject} bind:this={properties} assembly={() => commands.execute('mass')} />
  {#if model}
    {#key model}<AssemblyMass {saveProject} bind:this={mass} {model} {doc} />{/key}
  {/if}
  <CompanionDialog bind:this={companionDialog} resume={(file,scale,files)=>void open(file,scale,'mesh',files)} />
  <StepPreview bind:this={stepDialog} start={(file, project) => open(file, 1, project ? 'project' : 'step')} />
  <footer>
    <span class="engine">{ready ? "Local · " + backend : "○ Unavailable"}</span>{doc.parts.length - doc.hidden.size} / {doc.parts.length} parts
    <span>{triangles.toLocaleString('en-US')} tri<span class="suffix">angles</span></span>
    <button class="timeline" aria-label="Visibility & history" title="Visibility & history · Shift+V"
      disabled={busy || !!pending || !ready || !!preview} onclick={() => commands.execute('visibility')}>
      {@render icon('M4 11a8 8 0 1 1 2 7M4 5v6h6M12 7v5l3 2')}<span>History</span> R{doc.revision}
    </button>
    <button class="timeline formats" aria-label="File formats and import report" aria-haspopup="dialog"
      title="File formats and import report" disabled={!ready || busy || !!pending || !!preview} onclick={()=>commands.execute('formats')}>
      {@render icon('M6 3h8l4 4v14H6zM13 3v5h5M9 12h6m-6 4h4')}<span>Formats</span>
    </button>
    {#if preview || study}<span class="motion-status">{preview ? 'Preview' : 'Motion saved in session'}</span>{/if}
    <div class="spacer"></div>
    <span class="hint"
      >Drag to orbit &nbsp; · &nbsp; Right drag to pan &nbsp; · &nbsp; Scroll to zoom</span
    >
  </footer>
  {#if pending || busy}
    <div class="overlay">
      <div class="dialog" role="dialog" aria-modal="true" aria-label={pendingFormat ? "Choose " + pendingFormat.label + " units" : "Opening model"}>
        {#if pending}
          <h2>Choose {pendingFormat?.label} units</h2>
          <p class="source-name">{pending.file.name}</p>
          <p>Which units did the source model use?</p>
          {#if pendingFormat?.extension === 'obj'}
            <p>{pending.files.length ? pending.files.length+' companion '+(pending.files.length === 1 ? 'file' : 'files')+' selected.' : 'Add missing MTL files and textures after choosing units.'}</p>
            <label class="geometry-only"><input type="checkbox" bind:checked={geometryOnly} /> Geometry only · skip materials</label>
          {/if}
          {#each [['mm', 0.001], ['cm', 0.01], ['m', 1], ['in', 0.0254]] as unit}
            <button class="primary" onclick={() => pending && open(pending.file, +unit[1], 'mesh', geometryOnly ? undefined : pending.files)}>{unit[0]}</button>
          {/each}
          <button onclick={() => (pending = undefined)}>Cancel</button>
        {:else}
          {#if streaming}<AssemblyProgress {progress} {staged} />
          {:else}{openingStep ? 'Loading STEP engine and model…' : 'Opening locally…'}{/if}
          <button onclick={() => cancel()}>Cancel</button>
        {/if}
      </div>
    </div>
  {/if}
</main>
