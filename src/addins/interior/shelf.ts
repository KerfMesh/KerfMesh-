import {make,sample,validate,type Item} from './design'
import type {Definition} from '../../sdk/studio'

type Recipe=Pick<Item,'kind'|'width'|'height'|'depth'|'finish'|'mass'|'pushForce'|'forceHeight'|'insetMm'|'load'>
type Saved=Definition & {recipe:Recipe}
const key='kerfmesh.interior.library.1'
function recipe(p:Recipe):Recipe{
 const {kind,width,depth,height,finish,mass,pushForce,forceHeight=50,insetMm=kind==='Cabinet'?64:0,load}=p
 if(kind==='Object')throw Error('Choose a library definition before saving a generic shape.')
 return {kind,width,depth,height,finish,mass,pushForce,forceHeight,insetMm,...(kind==='Cabinet'?{load}:{})}
}
export function restore(item:Saved,x:number,z:number){
 return {...make(item.recipe.kind,x,z),...recipe(item.recipe),definition:{id:item.id,version:item.version}}
}
function definition(input:Recipe,id:string):Saved{
 if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid saved definition')
 const r=recipe(input)
 const doc=sample()
 doc.parts=[{...make(r.kind,2.8,2.2),...r}]
 validate(doc)
 return {id,version:'1.0.0',name:r.kind+' · '+r.finish,category:'My components',mode:'3d',tags:[r.kind,r.finish],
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
   if(r?.version!=='1.0.0'||this.items.some(i=>i.id===r.id))throw Error('Unsupported saved component version.')
   this.items.push(definition(r.recipe,r.id))
  }
 }
 private write(next:Saved[]){
  if(next.length>64)throw Error('Remove a saved component before adding another.')
  this.storage.setItem(key,JSON.stringify(next.map(({id,version,recipe})=>({id,version,recipe}))))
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
 remove(id:string){
  this.refresh()
  this.write(this.items.filter(i=>i.id!==id))
 }
 find(d:Definition){
  const saved=this.items.find(s=>s===d)
  if(!saved)throw Error('Refresh the library and select the component again.')
  return saved
 }
}
