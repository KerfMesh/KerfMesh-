import {make,sample,validate,validPresetVersion,type Item} from './design'
import type {Definition,Provider} from '../../sdk/studio'

type Recipe=Pick<Item,'kind'|'width'|'height'|'depth'|'finish'|'mass'|'friction'|'duration'|'offsetX'|'offsetZ'|'pushForce'|'forceHeight'|'insetMm'|'load'>
export type Saved=Definition & {recipe:Recipe}
import {libraryKey as key} from './library-key'
function recipe(p:Recipe):Recipe{
 const {kind,width,depth,height,finish,mass,pushForce,friction=.45,duration=.4,offsetX=0,offsetZ=0,forceHeight=50,insetMm=kind==='Cabinet'?64:0,load}=p
 if(kind==='Object')throw Error('Choose a library definition before saving a generic shape.')
 return {kind,width,depth,height,finish,mass,pushForce,friction,duration,offsetX,offsetZ,forceHeight,insetMm,...(kind==='Cabinet'?{load}:{})}
}
export function restore(item:Saved,x:number,z:number){
 return {...make(item.recipe.kind,x,z),...recipe(item.recipe),definition:{id:item.id,version:item.version}}
}
function definition(input:Recipe,id:string,version="1.0.0"):Saved{
 if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id)||!validPresetVersion(version))throw Error('Invalid saved definition')
 const r=recipe(input)
 const doc=sample()
 doc.room.openings=false
 doc.parts=[{...make(r.kind,2.8,2.2),...r}]
 validate(doc)
 return {id,version,name:r.kind+' · '+r.finish,category:'My components',mode:'3d',tags:[r.kind,r.finish],
  materials:[r.finish],symbol:'◇',recipe:r,description:r.width+' × '+r.depth+' × '+r.height+' m · '+r.mass+' kg'}
}
// Local snapshots retain dimensions and selected settings. No placement, measurement
// metadata, scene identity, camera data or project prices leave the design.
export class Shelf {
 items:Saved[]=[]
 constructor(private storage:Pick<Storage,'getItem'|'setItem'>){
  const text=storage.getItem(key)??'[]'
  if(text.length>50000)throw Error('Saved component library is too large.')
  const rows=JSON.parse(text)
  if(!Array.isArray(rows)||rows.length>64)throw Error('Cannot read saved components.')
  for(const r of rows){
   if(!validPresetVersion(r?.version)||this.items.some(i=>i.id===r.id))throw Error('Unsupported saved component version.')
   this.items.push(definition(r.recipe,r.id,r.version))
  }
 }
 private encode(rows:Saved[]){
  return JSON.stringify(rows.map(({id,version,recipe})=>({id,version,recipe})))
 }
 backup(){
  this.refresh()
  return JSON.stringify({format:'KerfMesh components',version:1,items:JSON.parse(this.encode(this.items))})
 }
 review(text:string){
  if(text.length>55000)throw Error('Library file too large.')
  const data=JSON.parse(text)
  if(data?.format!=='KerfMesh components'||data.version!==1||!Array.isArray(data.items))throw Error('Choose a component backup.')
  const fresh=new Shelf({getItem:()=>JSON.stringify(data.items),setItem(){}})
  this.refresh()
  const before=this.encode(this.items)
  const {additions,updates}=this.compare(fresh.items)
  if(this.items.length+additions.length>64)throw Error('Library would exceed 64 presets.')
  return {count:additions.length+updates.size,updates:[...updates.values()].map(item=>{
   const old=this.items.find(x=>x.id===item.id)!
   return old.name+' · '+old.version+' → '+item.version+' · '+item.description
  }),apply:()=>{
   this.refresh()
   if(this.encode(this.items)!==before)throw Error('Library changed. Review the file again.')
   this.write([...additions,...this.items.map(item=>updates.get(item.id)??item)])
  }}
 }
 private compare(incoming:Saved[]){
  const additions:Saved[]=[],updates=new Map<string,Saved>()
  for(const item of incoming){
   const prev=this.items.find(i=>i.id===item.id)
   if(!prev){additions.push(item);continue}
   if(this.encode([prev])===this.encode([item]))continue
   if(prev.recipe.kind!==item.recipe.kind||Number(item.version.slice(4))<=Number(prev.version.slice(4)))
    throw Error('Conflicting preset. Your library is unchanged.')
   updates.set(item.id,item)
  }
  return {additions,updates}
 }
 private write(next:Saved[]){
  if(next.length>64)throw Error('Remove a saved component before adding another.')
  const text=this.encode(next)
  if(text.length>50000)throw Error('Saved component library is too large.')
  this.storage.setItem(key,text)
  this.items.splice(0,this.items.length,...next)
 }
 refresh(){
  const fresh=new Shelf(this.storage)
  this.items.splice(0,this.items.length,...fresh.items)
 }
 save(p:Item){
  this.refresh()
  const d=definition(p,crypto.randomUUID())
  if(this.items.some(i=>JSON.stringify(i.recipe)===JSON.stringify(d.recipe)))return
  this.write([d,...this.items])
 }
 revise(p:Item){
  const ref=p.definition
  this.refresh()
  const current=this.items.find(i=>i.id===ref?.id)
  if(!ref||!current||current.version!==ref.version||current.recipe.kind!==p.kind)
   throw Error('Preset changed or unavailable. Review it again.')
  const updated=definition(p,current.id,'1.0.'+(Number(current.version.split('.')[2])+1))
  if(JSON.stringify(updated.recipe)===JSON.stringify(current.recipe))throw Error('No changes to save.')
  this.write(this.items.map(i=>i===current?updated:i))
  return updated
 }
 remove(id:string,version?:string){
  this.refresh()
  if(version&&!this.items.some(i=>i.id===id&&i.version===version))throw Error('Preset changed. Review it again.')
  this.write(this.items.filter(i=>i.id!==id))
 }
 find(d:Definition){
  const saved=this.items.find(s=>s===d)
  if(!saved)throw Error('Refresh the library and select the component again.')
  return saved
 }
}

type Placement={
 thumbnail:(id:string)=>string|undefined
 insert:(p:Item)=>void
 drag:(d:Definition,phase:'move'|'drop'|'cancel',x:number,y:number,custom?:Item)=>void
 cancel:()=>void
 room:()=>{width:number;depth:number}
 incoming:()=>boolean
}
export function savedComponents(local:Shelf,id:string,ui:Placement):Provider{
 const piece=(d:Definition)=>restore(local.find(d),0,0)
 return {id,items:local.items,
  resolve:async(key,signal)=>{signal.throwIfAborted();local.refresh();return local.items.find(i=>i.id===key)},
  configure:async d=>(await import('./configure')).configure(piece(d),ui.insert),
  thumbnail:d=>ui.thumbnail(local.find(d).recipe.kind),
  preview:d=>ui.insert(restore(local.find(d),ui.room().width/2,ui.room().depth/2)),
  drag:(d,phase,x,y)=>ui.drag(d,phase,x,y,!ui.incoming()&&phase!=='cancel'?piece(d):undefined),
  remove:d=>local.remove(d.id,d.version),cancel:ui.cancel}
}
