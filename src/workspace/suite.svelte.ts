import {protectEdits} from './unsaved'
import {offerAccount,openedApp} from './access'
import {Contributions} from '../sdk/extensions'
import {Checkpoint,RecoveryStore} from '../sdk/recovery'
import { ProjectError,readProject,type LocalProject } from '../sdk/addin-project'
import { EntryUnavailable } from './entry-loader'
import { ApplicationRegistry } from '../platform'
import { ApplicationWorkspace } from '../platform/workspace'
import { Catalog, Inputs, compatibility, type Grant,type Manifest,type Panel,type Studio } from '../sdk/studio'
import { Theme } from './theme.svelte'
import type { BrowserTarget } from './browser'

type Package={meta:Manifest;mount:(target:BrowserTarget,studio:Studio,project?:LocalProject)=>Promise<()=>void|Promise<void>>}
const policy:Grant[]=['library','inputs','local-files','worker','camera','contributions']
export class Suite {
  packages:Package[]=[]
  registry=new ApplicationRegistry<BrowserTarget>()
  panels=new Map<string,HTMLElement>()
  sessions=new Map<string,{meta:Manifest;studio:Studio;dirty:()=>boolean;visible:(v:boolean)=>void}>()
  workspace=new ApplicationWorkspace(this.registry,id=>this.target(id))
  theme=new Theme()
  page=$state<Panel>()
  active=$state('')
  busy=$state(false)
  error=$state('')
  version=$state(0)
  disabled=$state<string[]>([])
  failed=new Set<string>()
  ids=new Map<string,Manifest>()
  serial=0
  private reading?:AbortController
  private projects=new Map<string,LocalProject>()
  storage?:Storage
  disk?:RecoveryStore
  constructor(private root:HTMLElement) {
    try {
      this.storage=localStorage
      this.disk=new RecoveryStore(localStorage)
      const d=JSON.parse(localStorage.getItem('km.disabled')??'[]')
      if(Array.isArray(d)) this.disabled=d.filter(v=>typeof v==='string')
    } catch { /* optional */ }
  }
  add(pkg:Package){
    const m=pkg.meta
    if(this.ids.has(m.id)) throw Error('Duplicate application')
    this.register(m.id,pkg)
    this.packages.push(pkg)
  }
  private register(id:string,pkg:Package){
    const meta=pkg.meta
    this.registry.register({...meta,id,mount:async target=>{
      const ctl=new AbortController()
      const live=()=>!ctl.signal.aborted && !this.disabled.includes(meta.id)
      const session={meta,dirty:():boolean=>false,visible:(_v:boolean)=>{},studio:null as unknown as Studio}
      let inputs:Inputs|undefined,protectedEdits=false
      const studio:Studio={
        requestSave:save=>offerAccount(()=>{if(live()&&this.active===id)save()},ctl.signal),
        contributions:meta.grants.includes('contributions')?new Contributions(live,()=>{if(live())this.version++}):undefined,
        recovery:this.disk&&meta.project&&meta.grants.includes('local-files')&&meta.grants.includes('inputs')?
         new Checkpoint(this.disk,meta,live):undefined,
        instance:id,signal:ctl.signal,catalog:new Catalog(meta.mode,()=>live()&&meta.grants.includes('library'),this.storage,id,()=>this.active===id&&meta.grants.includes('inputs'),()=>this.active===id&&meta.grants.includes('local-files')),
        tracker:meta.grants.includes('camera')?async(root,signal)=>{
          if(!live()||this.active!==id||document.hidden||!target.target.contains(root)||!navigator.xr)
            throw Error('Inactive tracking session')
          signal.throwIfAborted()
          const session=await navigator.xr.requestSession('immersive-ar',{
            requiredFeatures:['dom-overlay','hit-test'],domOverlay:{root}
          })
          if(!live()||this.active!==id||signal.aborted){await session.end();throw Error('Inactive tracking session')}
          ctl.signal.addEventListener('abort',()=>void session.end().catch(()=>{}),{once:true,signal})
          return session
        }:undefined,
        depth:meta.grants.includes('camera')&&meta.grants.includes('worker')?async(root,signal)=>{
          if(!live()||this.active!==id||document.hidden||!target.target.contains(root)||!navigator.xr)
            throw Error('Inactive depth session')
          signal.throwIfAborted()
          const session=await navigator.xr.requestSession('immersive-ar',{
            requiredFeatures:['dom-overlay','depth-sensing'],domOverlay:{root},
            depthSensing:{usagePreference:['cpu-optimized'],dataFormatPreference:['luminance-alpha','float32']}
          })
          if(!live()||this.active!==id||signal.aborted){await session.end();throw Error('Inactive depth session')}
          ctl.signal.addEventListener('abort',()=>void session.end().catch(()=>{}),{once:true,signal})
          return session
        }:undefined,
        camera:meta.grants.includes('camera')?async signal=>{
          const provider=await import('../sdk/capture')
          if(!live()||this.active!==id||document.hidden)throw Error('Inactive camera session')
          return provider.openCamera(provider.cameraSignal(signal,ctl.signal))
        }:undefined,
        get inputs(){return inputs},
        bind:source=>{
          if(!live()||!meta.grants.includes('inputs'))throw Error('Inputs unavailable')
          const next:Inputs=new Inputs(id,source,()=>live()&&inputs===next&&this.active===id,this.storage)
          inputs=next
          return next
        },
        changed:()=>{if(live())this.version++},
        dirty:fn=>{
          session.dirty=fn
          if(!protectedEdits&&live()){
            protectEdits(window,ctl.signal,()=>session.dirty())
            protectedEdits=true
          }
        },visible:fn=>session.visible=fn,
        open:p=>{if(this.active===id&&live())this.open(p)}
      }
      session.studio=studio
      target.navigation.studio=studio
      const dispose=()=>{ctl.abort();studio.contributions?.dispose();studio.catalog.dispose();this.sessions.delete(id);target.target.replaceChildren()}
      try {
        const project=this.projects.get(id)
        this.projects.delete(id)
        const release=await pkg.mount(target,studio,project)
        this.sessions.set(id,session)
        return async()=>{await release();dispose()}
      }catch(e){dispose();throw e}
    }})
    this.ids.set(id,meta)
  }
  private target(id:string):BrowserTarget{
    let panel=this.panels.get(id)
    if(!panel){panel=document.createElement('div');panel.hidden=true;this.panels.set(id,panel);this.root.append(panel)}
    const that=this
    return {target:panel,navigation:{id,theme:this.theme,get active(){return that.active===id},
      apps:this.packages.filter(p=>p.meta.builtin).map(p=>p.meta),show:key=>void this.show(key)}}
  }
  status(m:Manifest) {
    void this.version
    return compatibility(m,policy)||(!m.builtin&&this.disabled.includes(m.id)?'Disabled':
      this.failed.has(m.id)?'Failed':[...this.sessions.values()].some(s=>s.meta===m)?'Running':'Enabled')
  }
  open(page?:Panel){this.reading?.abort();this.error='';this.page=page;this.version++}
  async openProject(file:File){
    if(this.busy||this.page!=='Apps')return
    this.reading?.abort()
    const ctl=this.reading=new AbortController()
    this.error=''
    try{
      const project=await readProject(file,this.packages.map(p=>p.meta),m=>this.status(m),ctl.signal)
      if(!ctl.signal.aborted)await this.show(project.application,true,project)
    }catch(e){
      if(!ctl.signal.aborted)this.error=e instanceof ProjectError?e.message:'Unable to read the local file.'
    }finally{if(ctl===this.reading)this.reading=undefined}
  }
  async show(id:string,fresh=false,project?:LocalProject) {
    const m=this.ids.get(id)
    if(!m||this.busy||compatibility(m,policy)||this.status(m)==='Disabled')return
    if(project&&(!fresh||m.builtin||m.id!==project.application||!m.grants.includes('local-files')))return
    this.reading?.abort()
    this.busy=true
    let created=false
    try {
      if(fresh&&!m.builtin){
        if(this.sessions.size>=8)throw new ProjectError('Close a workspace before opening another project.')
        const pkg=this.packages.find(p=>p.meta===m)!
        id=m.id+'.instance'+(++this.serial)
        this.register(id,pkg);created=true
        if(project)this.projects.set(id,project)
      }
      await this.workspace.show(id)
      openedApp(m.id,this.active,id)
      this.failed.delete(m.id)
      this.active=id
      for(const [key,p] of this.panels){p.hidden=key!==id;this.sessions.get(key)?.visible(key===id)}
      document.title=workspaceTitle(m)
      this.open()
    } catch(e){
      if(!this.sessions.has(id)){
        this.panels.get(id)?.remove();this.panels.delete(id)
        if(created){this.ids.delete(id);this.registry.unregister(id)}
      }
      if(!(e instanceof ProjectError)&&!this.sessions.has(m.id))this.failed.add(m.id)
      this.page='Apps'
      this.error=e instanceof ProjectError?e.message:e instanceof EntryUnavailable?'Download failed for '+m.name+'. Check your connection and retry.':
        'Could not open '+m.name+'. Close unused workspaces or retry.'
      if(!(e instanceof ProjectError))console.error(e)
    } finally {this.projects.delete(id);this.busy=false;this.version++}
  }
  async release(m:Manifest,only?:string){
    if(this.busy||m.builtin)return
    const ids=[...this.sessions].filter(([id,s])=>s.meta===m&&(!only||only===id)).map(([id])=>id)
    if(ids.some(id=>this.sessions.get(id)?.dirty())&&!confirm('Discard unsaved changes and close? Cancel to save first.'))return
    if(ids.includes(this.active)){
      await this.show(this.packages.find(p=>p.meta.builtin)!.meta.id)
      if(ids.includes(this.active))return
    }
    if(this.busy)return
    this.busy=true
    try {
      for(const id of ids){
        await this.workspace.release(id)
        this.panels.get(id)?.remove();this.panels.delete(id)
        if(id!==m.id){this.ids.delete(id);this.registry.unregister(id)}
      }
      if(!only){
        this.disabled=this.disabled.includes(m.id)?this.disabled.filter(x=>x!==m.id):[...this.disabled,m.id]
        try{this.storage?.setItem('km.disabled',JSON.stringify(this.disabled))}catch{/* session only */}
      }
      this.open('Apps')
    }catch{this.error='Could not close workspace.'}finally{this.busy=false}
  }
}

function workspaceTitle(m:Manifest){
 return m.id==='kerfmesh.interior'?'KerfMesh | 3D Room Planner & Interior Design':'KerfMesh · '+m.name
}
