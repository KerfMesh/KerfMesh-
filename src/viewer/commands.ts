import { CommandScope } from '../platform/commands'
import type { Action, DocumentSnapshot, View, DisplayMode } from '../sdk'

interface ViewerActions {
  studio?: import('../sdk/studio').Studio
  available(): boolean
  document(): DocumentSnapshot
  layout(): void
  saveProject(): void
  formats(report?:boolean): void
  reviewing():boolean
  toggleReview():void
  tryReview():void
  tryVise(): void
  tryConveyor(): void
  tryMaterials(): void
  tryAssembly(triangles:100000|1000000):void
  display(): DisplayMode
  setDisplay(mode:DisplayMode): void
  sourceColors(): boolean
  toggleColors(): void
  manageVisibility(): void
  hasCad(): boolean
  properties(): void
  assemblyMass(): void
  selected(): string
  moving(): boolean
  toggleMotion(): void
  measuring(): boolean
  cutting(): boolean
  expanded(): boolean
  toggleParts(): void
  toggleMeasure(): void
  toggleCut(): void
  visibility(action: Action): void
  history(action: 'undo' | 'redo'): void
  fit(view?: View): void
}

export const displayModes = {
  shaded: {label:'Shaded',shortcut:'Shift+D'},
  edges: {label:'Shaded with edges',shortcut:'Shift+E'},
  hlr: {label:'Hidden lines removed',shortcut:'Shift+R'},
  hlv: {label:'Hidden lines visible',shortcut:'Shift+T'},
  wireframe: {label:'Wireframe',shortcut:'Shift+W'},
} as const satisfies Record<DisplayMode,{label:string;shortcut:string}>

export const views = {
  iso: 'Isometric', front: 'Front', back: 'Back', left: 'Left',
  right: 'Right', top: 'Top', bottom: 'Bottom',
} satisfies Record<View, string>

const history = (app: ViewerActions) => [
  {
    id: 'undo', label: 'Undo', group: 'History', shortcut: 'Mod+Z',
    tool: { slot: 'history', icon: 'M9 4L3 10l6 6M3 10h11q7 0 7 9' },
    disabled: () => app.document().position ? undefined : 'No changes to undo',
    run: () => app.history('undo'),
  },
  {
    id: 'redo', label: 'Redo', group: 'History', shortcut: 'Mod+Shift+Z',
    tool: { slot: 'history', icon: 'M15 4l6 6-6 6m6-6H10q-7 0-7 9' },
    disabled: () => app.document().position + 1 < app.document().steps.length ? undefined : 'No changes to redo',
    run: () => app.history('redo'),
  },
] as const

const visibility = (app: ViewerActions) => [
  {
    id: 'hide', label: 'Hide', group: 'Parts', shortcut: 'Shift+H', tool: { slot: 'parts', caption: 'Hide', icon: 'M3 3l18 18M9 5.5Q16 3 22 12l-3 4M5 8l-3 4q5 9 14 6' },
    disabled: () => !app.selected() || app.document().hidden.has(app.selected()) ? 'Select a visible part' : undefined,
    run: () => app.visibility('hide'),
  },
  {
    id: 'isolate', label: 'Isolate', group: 'Parts', shortcut: 'Shift+I', tool: { slot: 'parts', caption: 'Isolate', icon: 'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M8 8h8v8H8z' },
    disabled: () => app.selected() ? undefined : 'Select a part',
    run: () => app.visibility('isolate'),
  },
  {
    id: 'show', label: 'Show all', group: 'Parts', shortcut: 'Shift+A', tool: { slot: 'parts', caption: 'Show all', icon: 'M2 12Q12-3 22 12 12 27 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z' },
    disabled: () => app.document().hidden.size ? undefined : 'All parts are visible',
    run: () => app.visibility('show'),
  },
] as const

/** Contribute inspection tools, camera presets, visibility history and the structure panel. */
export function viewerCommands(app: ViewerActions) {
  const empty = () => app.document().hidden.size === app.document().parts.length ? 'No visible parts' : undefined
  const definitions = [
    ...(app.studio?(['Apps','Inputs','Library'] as const).map(id=>({id:('shell.'+id.toLowerCase()) as `shell.${string}`,group:'Workspace',label:id==='Apps'?'Apps and add-ins':id,run:()=>app.studio!.open(id)})):[]),
    {
      id: 'obj-example', label: 'Try bench vise (OBJ, mm)', group: 'File', keywords: 'example sample Wavefront MTL material texture',
      disabled: () => app.document().sample ? undefined : 'Return to the sample first',
      run: app.tryVise,
    },
    {
      id: 'gltf-example', label: 'Try roller conveyor (glTF)', group: 'File', keywords: 'example sample multipart companion bin',
      disabled: () => app.document().sample ? undefined : 'Return to the sample first',
      run: app.tryConveyor,
    },
    {
      id: 'assembly-example', label: 'Try 500 parts · 100k triangles', group: 'File',
      keywords: 'sample performance benchmark spacer trays large assembly',
      disabled: () => app.document().sample ? undefined : 'Return to the sample first',
      run: () => app.tryAssembly(100000),
    },
    {
      id: 'assembly-stress', label: 'Try 500 parts · 1M triangles', group: 'File',
      keywords: 'sample performance benchmark spacer trays large assembly',
      disabled: () => app.document().sample ? undefined : 'Return to the sample first',
      run: () => app.tryAssembly(1000000),
    },
    {
      id: 'draw-stats', label: 'Viewport performance', group:'File',
      keywords: 'timing memory vertex buffers draw speed', run:()=>app.formats(true),
    },
    {
      id: 'surface-example', label: 'Try guarded conveyor', group: 'File', keywords: 'glTF metallic roughness transparency materials',
      disabled: () => app.document().sample ? undefined : 'Return to the sample first',
      run: app.tryMaterials,
    },
    {
      id: 'source-colors', label: 'Source colors', group: 'Display', keywords: 'materials texture neutral appearance',
      disabled: () => app.document().parts.some(p=>p.appearance) ? undefined : 'Open a model with materials',
      pressed: () => app.document().parts.some(p=>p.appearance) && app.sourceColors(), run: app.toggleColors,
    },
    {
      id: 'formats', label: 'File formats and import report', group: 'File',
      keywords: 'CAD compatibility diagnostics conversion STEP SOLIDWORKS IGES supported extensions',
      run: () => app.formats(),
    },
    {
      id: 'save', label: 'Save project as', group: 'File', shortcut: 'Mod+S', keywords: 'kerfmesh download',
      disabled: () => app.document().sample ? 'Open a model to save a project' : undefined,
      run: app.saveProject,
    },
    {
      id:'review',label:'Inspection review',group:'Inspect',shortcut:'Shift+Q',
      keywords:'supplier shop floor static tolerance gap clearance dimension package comment handoff',
      pressed:app.reviewing,run:app.toggleReview,
      disabled:()=>!app.reviewing() && app.document().parts.length<2
        ? 'Open a model with two parts' : undefined,
    },
    {
      id:'review-example',label:'Try roller inspection',group:'File',keywords:'supplier review example check clearance',
      disabled:()=>app.document().sample ? undefined : 'Return to the sample first',
      run:app.tryReview,
    },
    {
      id: 'measure', label: 'Measure', group: 'Inspect', shortcut: 'Shift+M', keywords: 'distance angle ruler',
      tool: { slot: 'inspect', caption: 'Measure', icon: 'M2 16L16 2l6 6L8 22zM6 12l3 3m1-7 2 2m2-6 3 3' },
      pressed: app.measuring, run: app.toggleMeasure,
    },
    {
      id: 'section', label: 'Section', group: 'Inspect', shortcut: 'Shift+S', keywords: 'cut clipping plane',
      tool: { slot: 'inspect', caption: 'Section', icon: 'M4 8V4h16v4M4 16v4h16v-4M2 12h20M8 20l4-4m2 4 4-4' },
      pressed: app.cutting, run: app.toggleCut,
    },
    {
      id: 'properties', label: 'CAD properties', group: 'Inspect', shortcut: 'Shift+G',
      keywords: 'area volume surface mass center centre centroid STEP',
      tool: { slot: 'cad', caption: 'Properties', icon: 'M4 4h16v16H4zM8 9h8M8 13h2m4 0h2M8 16h2m4 0h2' },
      disabled: () => app.hasCad() ? undefined : 'Open a STEP model',
      run: app.properties,
    },
    {
      id: 'mass', label: 'Assembly mass', group: 'Inspect', shortcut: 'Shift+B',
      keywords: 'material density weight center of gravity volume STEP',
      disabled: () => app.hasCad() ? undefined : 'Open a STEP model',
      run: app.assemblyMass,
    },
    {
      id: 'motion', label: 'Joint motion', group: 'Assembly', shortcut: 'Shift+J',
      keywords: 'gear rotation slide joint shaft ratio preview',
      tool: { slot: 'motion', caption: 'Motion', icon: 'M4 12a8 8 0 1 1 3 6M4 6v6h6M12 9a3 3 0 1 0 .01 6A3 3 0 0 0 12 9' },
      pressed: app.moving, disabled: empty, run: app.toggleMotion,
    },
    {
      id: 'fit', label: 'Fit', group: 'Camera', shortcut: 'Shift+F', keywords: 'zoom extents',
      tool: { slot: 'fit', caption: 'Fit', icon: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6' },
      disabled: empty, run: () => app.fit(),
    },
    { id: 'structure', label: 'Structure panel', group: 'Panels', shortcut: 'Shift+P',
      keywords: 'parts tree explorer', pressed: app.expanded, run: app.toggleParts },
    { id: 'layout', label: 'Workspace layout', group: 'Panels', shortcut: 'Shift+L',
      keywords: 'customize toolbar dock structure resize', run: app.layout },
    { id: 'visibility', label: 'Visibility & history', group: 'Parts', shortcut: 'Shift+V',
      tool: { slot: 'extra', icon: 'M4 11a8 8 0 1 1 2 7M4 5v6h6M12 7v5l3 2' },
      keywords: 'bulk hide show restore revision timeline', run: app.manageVisibility },
    ...visibility(app), ...history(app),
    ...(Object.keys(displayModes) as DisplayMode[]).map(mode=>({
      id: `display.${mode}` as const, ...displayModes[mode], group:'Display',
      keywords:'display mode render style mesh',
      pressed:()=>app.display()===mode, run:()=>app.setDisplay(mode),
    })),
    ...(Object.keys(views) as View[]).map(view => ({
      id: `view.${view}` as const, label: views[view] + ' view', group: 'Camera',
      disabled: empty, run: () => app.fit(view),
    })),
  ] as const
  return new CommandScope(definitions.map(item => ({
    ...item,
    disabled: () => app.moving() && item.group !== 'Camera' && item.id !== 'motion'
      ? 'Finish the motion preview first' : 'disabled' in item ? item.disabled?.() : undefined,
  })), app.available)
}
