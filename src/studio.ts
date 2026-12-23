import { mount, unmount } from 'svelte'
import type { Manifest,Entry } from './sdk/studio'
import { Suite } from './workspace/suite.svelte'
import Hub from './workspace/Hub.svelte'
import './viewer/style.css'
import './viewer/layout.css'
import './workspace/studio.css'

const root=document.getElementById('app')!
const suite=new Suite(root)
const common={version:'0.4.2',publisher:'KerfMesh',sdk:1,category:'Core',builtin:true,grants:['inputs'] as const}
suite.add({meta:{...common,id:'kerfmesh.viewer',name:'Viewer',description:'Inspect meshes and STEP assemblies.',mode:'3d'},
  async mount({target,navigation}){
    const [{default:Viewer},{createViewer,read,sample,openStep}]=await Promise.all([import('./viewer/App.svelte'),import('./sdk')])
    const services={createViewer,read,sample,openStep:window.isSecureContext?openStep:undefined}
    const instance=mount(Viewer,{target,props:{navigation,services}})
    return ()=>unmount(instance)
  }})
suite.add({meta:{...common,id:'kerfmesh.drawing',name:'Drawing',description:'Inspect the dimensioned plate.',mode:'2d'},
  async mount({target,navigation}){
    const {default:Drawing}=await import('./drawing/Drawing.svelte')
    const instance=mount(Drawing,{target,props:{navigation}})
    return ()=>unmount(instance)
  }})
const modules=import.meta.glob<Entry>('./addins/*/entry.ts')
const manifests=import.meta.glob<Manifest>('./addins/*/manifest.ts',{eager:true,import:'default'})
for(const [path,meta] of Object.entries(manifests)) {
  const load=modules[path.replace('/manifest.ts','/entry.ts')]
  suite.add({meta,mount:async({target},studio)=>(await load()).activate(target,studio)})
}
const hub=mount(Hub,{target:root,props:{suite}})
const requested=new URLSearchParams(location.search).get('app')
const app=suite.packages.find(p=>p.meta.id===requested&&suite.status(p.meta)==='Enabled')
void suite.show(app?.meta.id??'kerfmesh.viewer')
if(import.meta.hot)import.meta.hot.dispose(()=>{void suite.workspace.close();void unmount(hub)})
