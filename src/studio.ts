import {visit} from './workspace/access'
import { entryLoader } from './workspace/entry-loader'
import { ProjectError } from './sdk/addin-project'
import { startup } from './workspace/startup'
import { mount, unmount } from 'svelte'
import type { Manifest,Entry,AgentLoader } from './sdk/studio'
import { Suite } from './workspace/suite.svelte'
import PanelHost from './workspace/PanelHost.svelte'
import './viewer/style.css'
import './viewer/layout.css'
import './workspace/studio.css'

visit()
const root=document.getElementById('app')!
const suite=new Suite(root)
const common={version:'0.4.2',publisher:'KerfMesh',sdk:1,category:'Core',builtin:true,grants:['inputs'] as const}
suite.add({meta:{...common,id:'kerfmesh.viewer',name:'Viewer',description:'Inspect meshes and STEP assemblies.',mode:'3d'},
  async mount({target,navigation}){
    const [{default:Viewer},{createViewer,read,sample,openStep},{bindConcept}]=await Promise.all([import('./viewer/App.svelte'),import('./sdk'),import('./viewer/agent')])
    const services={createViewer,read,sample,openStep:window.isSecureContext?openStep:undefined}
    const instance=mount(Viewer,{target,props:{navigation,services,bindConcept}})
    return ()=>unmount(instance)
  }})
suite.add({meta:{...common,id:'kerfmesh.drawing',name:'Drawing',description:'Inspect the dimensioned plate.',mode:'2d'},
  async mount({target,navigation}){
    const {default:Drawing}=await import('./drawing/Drawing.svelte')
    const instance=mount(Drawing,{target,props:{navigation}})
    return ()=>unmount(instance)
  }})
const modules=import.meta.glob<Entry>('./addins/*/entry.ts')
// A distinct local entry specifier avoids reusing a failed module-map key.
const alternates=import.meta.glob<Entry>('./addins/*/entry.ts',{query:'?retry'})
const manifests=import.meta.glob<Manifest>('./addins/*/manifest.ts',{eager:true,import:'default'})
const vocabularies=import.meta.glob<{default:import('./sdk/studio').AgentVocabulary}>('./addins/*/agent.ts')
const agents=new Map<string,AgentLoader>()
agents.set('kerfmesh.viewer',()=>import('./viewer/agent'))
for(const [path,meta] of Object.entries(manifests)) {
  const vocabulary=vocabularies[path.replace('/manifest.ts','/agent.ts')]
  if(vocabulary)agents.set(meta.id,vocabulary)
  const key=path.replace('/manifest.ts','/entry.ts')
  const load=entryLoader(modules[key],alternates[key])
  suite.add({meta,mount:async({target},studio,project)=>{
    const entry=await load(studio.signal)
    if(!project)return entry.activate(target,studio)
    if(!entry.openProject)throw new ProjectError('This add-in cannot open saved projects.')
    return entry.openProject(target,studio,project)
  }})
}
const hub=mount(PanelHost,{target:root,props:{suite,agents}})
void suite.show(startup(location.search,suite.packages.filter(p=>suite.status(p.meta)==='Enabled').map(p=>p.meta.id)))
if(import.meta.hot)import.meta.hot.dispose(()=>{void suite.workspace.close();void unmount(hub)})
