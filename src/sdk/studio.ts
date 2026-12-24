import {permitted,groupEntries} from './input-groups'
import {Discovery} from './discovery'
import {linkedEdits} from './linked'
import type { ApplicationManifest, ApplicationMode } from '../platform'

export type Grant='inputs'|'library'|'worker'|'local-files'|'camera'|'contributions'
export interface Manifest extends ApplicationManifest {
  project?:import('./addin-project').ProjectFormat
  version:string; sdk:number; publisher:string; description:string; category:string
  grants:readonly Grant[]; planned?:boolean; builtin?:boolean
}
export function compatibility(m:Manifest,allowed:readonly Grant[]) {
  if (m.planned) return 'Planned'
  if (!m.id||!m.name||!m.publisher||!Array.isArray(m.grants)||m.sdk!==1 || !/^\d+\.\d+\.\d+$/.test(m.version)) return 'Incompatible'
  if (!m.grants.every(g=>allowed.includes(g))) return 'Permission denied'
  return ''
}
export type Value=number|string|boolean
export type Changes=Record<string,Value>
export interface Field {
  id:string; target:string; path:string[]; label:string; unit:string
  type:'number'|'choice'|'boolean'|'text'; min?:number; max?:number; step?:number
  group?:{kind:'vector'|'composite'|'reference';id:string;component:string}
  link?:string;scope?:'document'|'tool'|'preference';dependencies?:string[];trackable?:boolean
  choices?:string[]; sensitive?:boolean; permitted?:boolean; readonly?:boolean; description?:string
}
export interface Binding {
  document:string
  revision():number
  fields():Field[]
  read(id:string):Value
  validate?(values:Changes):void
  commit(values:Changes):void
  locate(id:string):void
  undo():void
  redo():void
}
type Use={count:number;time:number;pin:boolean}
type Persistence=Pick<Storage,'getItem'|'setItem'>
export type Proposal={binding:string;document:string;revision:number;changes:Changes}
export class Inputs {
  private readonly binding=crypto.randomUUID()
  private uses=new Map<string,Use>()
  private last=0
  track=true
  private key:string
  constructor(readonly namespace:string,private source:Binding,private allowed:()=>boolean,private store?:Persistence) {
    this.key='km.inputs.v1.'+JSON.stringify([namespace,source.document])
    try {
      const data=JSON.parse(store?.getItem(this.key)??'{}')
      if(data.version!==undefined&&data.version!==1)return
      this.track=data.track!==false
      for (const [id,u] of (data.uses??[]).slice(0,150))
        if (typeof id==='string' && typeof u?.pin==='boolean' && Number.isSafeInteger(u.count) && u.count>=0 && Number.isSafeInteger(u.time)) {
          this.uses.set(id,{time:u.time,count:Math.min(u.count,999999),pin:u.pin});this.last=Math.max(this.last,u.time)
        }
    } catch { /* Browser storage can be unavailable. */ }
  }
  private save() {
    const entries=[...this.uses].sort((a,b)=>Number(b[1].pin)-Number(a[1].pin)||b[1].time-a[1].time).slice(0,150)
    this.uses=new Map(entries)
    try {this.store?.setItem(this.key,JSON.stringify({version:1,uses:entries,track:this.track}))} catch { /* session only */ }
  }
  private require() {if (!this.allowed()) throw Error('Inactive input scope')}
  describe(){
    this.require()
    const s=this.schema(),allowed=new Set(s.fields.map(f=>f.id))
    const properties:Record<string,unknown>=Object.create(null)
    const fields=s.fields.map(f=>{
      const operations=f.readonly?['read','locate']:['read','locate','propose']
      if(!f.readonly)properties[f.id]=f.type==='choice'?{type:'string',enum:f.choices}:
        f.type==='number'?{type:'number',minimum:f.min,maximum:f.max}:
        f.type==='boolean'?{type:'boolean'}:{type:'string',maxLength:200}
      return {...f,scope:f.scope??'document',dependencies:f.dependencies?.filter(k=>allowed.has(k)),operations}
    })
    return structuredClone({...s,fields,proposalSchema:{
      $schema:'https://json-schema.org/draft/2020-12/schema',type:'object',additionalProperties:false,
      required:['document','revision','changes'],properties:{document:{const:s.document},revision:{const:s.revision},
       changes:{type:'object',minProperties:1,additionalProperties:false,properties}}
    }})
  }
  proposeGroup(target:string,id:string,components:Record<string,{unit:string;value:Value}>){
    return this.proposeMeasured(groupEntries(this.schema().fields,target,id,components))
  }
  proposeMeasured(entries:readonly {id:string;unit:string;value:Value}[]){
    this.require()
    const fields=new Map(this.schema().fields.map(f=>[f.id,f]))
    if(entries.some(e=>!fields.has(e.id)||fields.get(e.id)!.unit!==e.unit)||
      new Set(entries.map(e=>e.id)).size!==entries.length)throw Error('Unknown, duplicate or incompatible measurement')
    const proposal=this.propose(Object.fromEntries(entries.map(e=>[e.id,e.value])))
    this.preview(proposal)
    return proposal
  }
  schema() {
    const fields=this.allowed()?permitted(this.source.fields()):[]
    return {version:1,namespace:this.namespace,document:this.source.document,revision:this.source.revision(),fields}
  }
  // One descriptor pass per render, even for a large model.
  view(mode:string,query=''){
    this.require()
    return this.list(mode,query).map(field=>({field,value:this.source.read(field.id),usage:this.usage(field.id)}))
  }
  list(mode:string,query='') {
    const rows=this.schema().fields.filter(f=>[...f.path,f.label,f.unit].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    const usage=(f:Field)=>this.usage(f.id)
    return rows.filter(f=>mode==='All inputs'||(mode==='Linked'?!!f.link:mode==='Pinned'?usage(f).pin:usage(f).count>0))
      .sort((a,b)=>mode==='All inputs'?0:(mode==='Frequent'?usage(b).count-usage(a).count:0)||usage(b).time-usage(a).time)
  }
  usage(id:string) {return this.uses.get(id)??{count:0,time:0,pin:false}}
  pin(id:string) {
    this.require()
    if (!this.schema().fields.some(f=>f.id===id)) throw Error('Unknown input')
    const u=this.usage(id)
    this.uses.set(id,{...u,pin:!u.pin});this.save()
  }
  history(on:boolean) {this.require();this.track=on;if(!on)this.clear();else this.save()}
  clear() {
    this.require()
    for(const [id,u] of this.uses)if(u.pin)this.uses.set(id,{pin:true,count:0,time:0});else this.uses.delete(id)
    this.last=0
    this.save()
  }
  discard(p:Proposal,id:string):Proposal|undefined {
    this.require()
    const fields=this.schema().fields
    const target=fields.find(f=>f.id===id)
    if(p.binding!==this.binding||!target)throw Error('Unavailable input')
    const changes={...p.changes}
    for(const f of fields)if(f.id===id||target.link&&f.link===target.link)delete changes[f.id]
    return Object.keys(changes).length?{...p,changes}:undefined
  }
  read(id:string) {
    this.require()
    if (!this.schema().fields.some(f=>f.id===id)) throw Error('Unknown input')
    return this.source.read(id)
  }
  propose(changes:Changes):Proposal {
    this.require()
    const {document,revision}=this.schema()
    return {binding:this.binding,document,revision,changes:{...changes}}
  }
  preview(p:Proposal) {
    this.require()
    const s=this.schema()
    if (p.binding!==this.binding || p.document!==s.document || p.revision!==s.revision) throw Error('Document changed. Cancel and try again.')
    const changes=linkedEdits(s.fields,p.changes)
    const keys=Object.keys(changes)
    if (!keys.length) return []
    const index=new Map(s.fields.map(f=>[f.id,f]))
    const rows=keys.map(id=>{
      const f=index.get(id),v=changes[id]
      if (!f || f.readonly) throw Error('Unavailable input')
      if (f.type==='number'?typeof v!=='number'||!Number.isFinite(v)||v<(f.min??-Infinity)||v>(f.max??Infinity)
        :f.type==='choice'?typeof v!=='string'||!f.choices?.includes(v)
        :f.type==='boolean'?typeof v!=='boolean':typeof v!=='string'||v.length>200)
        throw Error('Check '+f.label+' '+f.unit+' '+(f.type==='number'?(f.min??'')+' … '+(f.max??''):''))
      return {field:f,from:this.source.read(id),to:v}
    })
    if(new Set(rows.map(r=>r.field.scope??'document')).size>1)throw Error('Apply separate scopes independently.')
    this.source.validate?.(changes)
    return rows
  }
  apply(p:Proposal){
    const rows=this.preview(p)
    if(!rows.length)return
    this.require()
    if(this.source.revision()!==p.revision)throw Error('Document changed. Cancel and try again.')
    this.source.commit(Object.fromEntries(rows.map(r=>[r.field.id,r.to])))
    if (this.track) {
      for(const {field} of rows) {
        if(field.trackable===false||!Object.hasOwn(p.changes,field.id))continue
        const id=field.id
        const u=this.usage(id)
        this.uses.set(id,{...u,count:Math.min(u.count+1,999999),time:this.last=Math.max(Date.now(),this.last+1)})
      }
      this.save()
    }
  }
  locate(id:string){this.read(id);this.source.locate(id)}
  undo(){this.require();this.source.undo()}
  redo(){this.require();this.source.redo()}
}

export type Definition={id:string;version:string;name:string;category:string;description:string;mode:ApplicationMode;tags:string[];symbol:string;supplier?:string;materials?:string[];license?:string}
export interface Provider {
  id:string
  items:readonly Definition[]
  discover?(signal:AbortSignal):Promise<readonly Definition[]>
  preview(item:Definition):void
  resolve?(id:string,signal:AbortSignal):Promise<Definition|undefined>
  transfer?():Promise<{backup():string;review(text:string):{count:number;updates?:string[];apply():void}}>
  configure?(item:Definition):Promise<Binding>
  remove?(item:Definition):void
  thumbnail?(item:Definition):string|undefined
  drag?(item:Definition,phase:'move'|'drop'|'cancel',clientX:number,clientY:number):void
  cancel():void
}
export class Catalog {
  private pages=new Discovery()
  refresh(signal:AbortSignal){
    if(!this.allowed())throw Error('Catalog unavailable')
    return this.pages.refresh([...this.providers.values()],this.allowed,signal)
  }
  recent:string[]=[]
  placed(provider:string,id:string) {
    const p=this.providers.get(provider)
    if(!this.allowed()||!p||!this.pages.items(p).some(i=>i.id===id))return
    const key=provider+'/'+id
    this.recent=[key,...this.recent.filter(k=>k!==key)].slice(0,20)
    try{this.storage?.setItem('km.recent.'+this.namespace,JSON.stringify(this.recent))}catch{/* optional */}
  }
  private providers=new Map<string,Provider>()
  constructor(private mode:ApplicationMode,private allowed:()=>boolean,private storage?:Persistence,private namespace='',private canConfigure:()=>boolean=allowed,private files:()=>boolean=allowed){
    try{
      const data=JSON.parse(storage?.getItem('km.recent.'+namespace)??'[]')
      if(Array.isArray(data))this.recent=data.filter(k=>typeof k==='string'&&k.length<=200).slice(0,20)
    }catch{/* optional */}
  }
  register(p:Provider) {
    if (!this.allowed()||!p.id||this.providers.has(p.id)||new Set(p.items.map(x=>x.id)).size!==p.items.length ||
      p.items.some(x=>!x.version||!x.id)) throw Error('Invalid or denied provider')
    this.providers.set(p.id,p)
    return ()=>{if(this.providers.get(p.id)===p){this.providers.delete(p.id);this.pages.forget(p);p.cancel()}}
  }
  search(q='',category='',facets:{material?:string;supplier?:string;provider?:string}={}) {
    if(!this.allowed())return []
    return [...this.providers.values()].flatMap(provider=>this.pages.items(provider)
      .filter(i=>(!facets.material||i.materials?.includes(facets.material))&&
        (!facets.provider||facets.provider===provider.id)&&(!facets.supplier||facets.supplier===i.supplier)&&
        (this.mode==='hybrid'||this.mode===i.mode)&&(!category||i.category===category)&&
        [i.name,i.id,i.version,provider.id,i.supplier??'',i.category,...i.tags,...(i.materials??[])].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
      .map(item=>({item,provider})))
  }
  transferable(){
    return this.allowed()&&this.files()?[...this.providers.values()].filter(p=>p.transfer):[]
  }
  async resolve(provider:string,id:string,signal:AbortSignal){
    signal.throwIfAborted()
    const source=this.providers.get(provider)
    const active=()=>this.allowed()&&this.providers.get(provider)===source
    if(!source||!active())throw Error('Unavailable provider')
    const latest=source.resolve?await source.resolve(id,signal):this.pages.items(source).find(i=>i.id===id)
    signal.throwIfAborted()
    if(!active()||latest&&(latest.id!==id||!latest.version||this.mode!=='hybrid'&&this.mode!==latest.mode))
     throw Error('Component source changed or unavailable.')
    return latest
  }
  async configure(provider:Provider,item:Definition){
    const version=item.version
    const available=()=>this.canConfigure()&&version===item.version&&this.search().some(r=>r.provider===provider&&r.item===item)
    if(!provider.configure||!available())throw Error('Unavailable definition')
    const binding=await provider.configure(item)
    if(!available())throw Error('Definition changed. Choose the component again.')
    const inputs=new Inputs(this.namespace+'.placement',binding,available)
    inputs.history(false)
    return inputs
  }
  remove(provider:Provider,item:Definition){
    if(!provider.remove||!this.search().some(r=>r.provider===provider&&r.item===item))throw Error('Unavailable definition')
    provider.remove(item)
    this.recent=this.recent.filter(k=>k!==provider.id+'/'+item.id)
    try{this.storage?.setItem('km.recent.'+this.namespace,JSON.stringify(this.recent))}catch{/* optional */}
  }
  preview(provider:Provider,item:Definition) {
    if(!this.search().some(r=>r.provider===provider&&r.item===item))throw Error('Unavailable definition')
    provider.preview(item)
  }
  dispose(){
    this.recent=[]
    const all=[...this.providers.values()]
    this.pages.forget();this.providers.clear()
    for(const p of all)try{p.cancel()}catch(e){console.error('Provider cleanup failed',e)}
  }
}
export type Panel='Apps'|'Inputs'|'Library'
export interface Studio {
  readonly contributions?:import('./extensions').Contributions
  readonly recovery?:import('./recovery').Checkpoint
  readonly instance:string
  readonly signal:AbortSignal
  readonly tracker?:import('./tracking').Tracker
  readonly depth?:import('./depth').DepthProvider
  readonly camera?:import('./capture').CameraProvider
  readonly catalog:Catalog
  readonly inputs?:Inputs
  bind(source:Binding):Inputs
  open(panel:Panel):void
  changed():void
  dirty(check:()=>boolean):void
  visible(callback:(visible:boolean)=>void):void
}
type Release=()=>void|Promise<void>
export type Entry={
  activate(target:HTMLElement,studio:Studio):Release|Promise<Release>
  openProject?(target:HTMLElement,studio:Studio,project:import('./addin-project').LocalProject):Release|Promise<Release>
}
