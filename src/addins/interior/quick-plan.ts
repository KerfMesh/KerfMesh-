import type {Field} from '../../sdk/studio'
import {checkStudyField} from '../../sdk/studies'
import {layouts,limits} from './collection/envelopes'
import {change,emptyRoom,fields,fits,make,read,sample,type Design,type Item} from './design'

const floor=['room.width','room.depth']
const room=[...floor,'room.height','room.doorWidth']
const tools=new Map([
 ['room',room],['plan-2d',room],['room-3d',room],
 ['budget',[...floor,'budget','labor','delivery','tax']],
 ['place',[...floor,'sofa.depth','sofa.width']],
 ['wardrobe',['room.width','wardrobe.width','wardrobe.height','wardrobe.depth']],
 ['kitchen',[...floor,'island.width','island.depth']]
])
const labels:Record<string,string>={
 'room.width':'Room width','room.depth':'Room depth','room.height':'Ceiling height',
 'sofa.depth':'Sofa length','sofa.width':'Sofa depth',budget:'Budget',labor:'Labour'
}
type Input=Field & {initial:number}
type Values=Record<string,number>
type Model=keyof typeof layouts
type Block=Pick<Item,'width'|'depth'|'height'|'x'|'z'|'id'> & {kind:Model}

function block(kind:Model,id:string,x=0,z=0):Block{
 const [w,d,h]=layouts[kind][0]
 return {kind,id,width:w/1000,depth:d/1000,height:h/1000,x,z}
}
function dimensions(p:Block):Input[]{
 const bounds=limits(layouts[p.kind][0])
 return (['width','depth','height'] as const).map(k=>({
  type:'number',id:p.id+'.'+k,initial:p[k],label:(p.id==='island'?'Island ':'Unit ')+k,
  min:bounds[k][0],max:bounds[k][1],step:.01,unit:'m',target:p.id,path:['Interior',p.kind]
 }))
}
// Select only the existing controls used by this task. Keep layout models out of the page bundle.
declare const __GUIDE_BUILD__:boolean
declare const __ROOM_INPUTS__:Input[]
export function quickFields(key:string):Input[]{
 if(typeof __GUIDE_BUILD__!=='undefined')return __ROOM_INPUTS__
 const ids=tools.get(key)
 if(!ids)throw Error('Unknown room tool')
 const d=sample()
 if(key==='place')d.parts=[make('Sofa',0,0,'sofa')]
 const extras=key==='kitchen'?dimensions(block('Kitchen island','island')):dimensions(block('Wardrobe','wardrobe'))
 const schema=fields(d)
 return ids.map(id=>{
  const field=extras.find(f=>f.id===id)??{...schema.find(f=>f.id===id)!,initial:Number(read(d,id))}
  return {...field,label:labels[id]??field.label,target:'interior-quick-'+key+'-'+field.target}
 })
}
function check(f:Field,v:number){
 try{checkStudyField(f,v)}
 catch{throw Error(f.label+' must be between '+f.min+' and '+f.max+' '+f.unit+'.')}
 const places=f.unit==='m'?3:2
 if(Number(v.toFixed(places))!==v)throw Error('Use up to '+(places===3?'three':'two')+' decimal places for '+f.label.toLowerCase()+'.')
}
function fitOpenings(r:Design['room']){
 r.doorHeight=Math.min(r.doorHeight,r.height-.08)
 r.windowWidth=Math.min(r.windowWidth,r.depth-.5)
 r.windowBack=Math.max(.25,Math.min(r.windowBack,r.depth-.25-r.windowWidth))
 r.windowHeight=Math.min(r.windowHeight,r.height-r.sill-.025)
}
function kitchen(r:Design['room'],v:Values){
 const bank=(['Pantry','Sink unit','Drawer base','Hob unit'] as const).map((kind,i)=>block(kind,'base-'+i))
 const span=bank.reduce((w,p)=>w+p.width,0)
 if(r.width<span-1e-8)throw Error('The four wall units need '+span.toFixed(2)+' m of room width.')
 let left=(r.width-span)/2
 for(const p of bank){
  p.x=left+p.width/2
  p.z=p.depth/2
  left+=p.width
 }
 const front=Math.max(...bank.map(p=>p.depth))
 const size={width:v['island.width'],depth:v['island.depth']}
 if(size.depth+front>r.depth+1e-8)throw Error('Reduce island depth or increase room depth.')
 const island={...block('Kitchen island','island',r.width/2,(r.depth+front)/2),...size}
 return [island,...bank]
}
function wardrobe(r:Design['room'],v:Values){
 const width=v['wardrobe.width'],height=v['wardrobe.height'],depth=v['wardrobe.depth']
 if(width>r.width)throw Error('Reduce the wardrobe width to fit the wall.')
 return [{...block('Wardrobe','wardrobe',r.width/2,depth/2),width,depth,height}]
}
function layout(key:string,d:Design,v:Values):Block[]{
 if(key==='wardrobe')return wardrobe(d.room,v)
 if(key==='kitchen')return kitchen(d.room,v)
 return []
}
function configure(key:string,d:Design){
 if(key==='place'){
  emptyRoom(d)
  d.parts=[make('Sofa',0,0,'sofa')]
 }else if(key!=='room-3d'&&key!=='budget'&&key!=='room')emptyRoom(d)
 if(['place','wardrobe','kitchen'].includes(key))d.room.openings=false
}
// Reserve the sweep of the guide's left-hinged door in addition to the closed doorway.
function clearLayout(d:Design){
 const r=d.room,left=r.width-r.doorRight-r.doorWidth
 return d.parts.every(p=>fits(d,p)&&(p.x+p.width/2<=left||p.z-p.depth/2>=r.doorWidth+.05))
}
function position(key:string,d:Design){
 const r=d.room
 if(key==='place'){
  const sofa=d.parts[0]
  sofa.x=r.width/2
  sofa.z=r.depth/2
  if(!fits(d,sofa))throw Error('Shorten the sofa or increase room depth.')
 }else if(d.parts.length){
  if(r.height<2.4)r.decor=false
  if(clearLayout(d))return
  // A second bounded arrangement keeps common 3 × 3 m rooms usable without a grid search.
  r.decor=false
  const [cabinet,sofa,table,plant]=d.parts
  cabinet.x=r.width-.9
  cabinet.z=r.depth-.36
  sofa.z=table.z=r.depth/2
  table.x=2.02
  plant.x=1.45
  plant.z=.33
  if(!clearLayout(d))d.parts=[]
 }
}
// Both the guide and editor run this typed command. Only complete, bounded numeric edits survive.
export function plan(key:string,v:Values,inputs=quickFields(key)){
 if(Object.keys(v).length!==inputs.length)throw Error('Incomplete dimensions')
 const d=sample(),changes:Values={}
 configure(key,d)
 const params=new URLSearchParams({calc:key})
 for(const f of inputs){
  check(f,v[f.id])
  params.set(f.id,String(v[f.id]))
  if(!/^(wardrobe|island)\./.test(f.id))changes[f.id]=v[f.id]
 }
 change(d,changes)
 fitOpenings(d.room)
 position(key,d)
 return {d,blocks:layout(key,d,v),hash:'#'+params}
}
export type Plan=ReturnType<typeof plan>
export function fromLink(key:string,hash:string){
 if(!tools.has(key)||!hash.startsWith('#calc=')||hash.length>512)return
 const params=new URLSearchParams(hash.slice(1))
 if(params.get('calc')!==key)return
 const values:Values=Object.create(null)
 for(const [id,raw] of params)if(id!=='calc')values[id]=Number(raw)
 try{
  const next=plan(key,values)
  if(hash===next.hash)return next
 }catch{/* Malformed or incompatible links leave the built-in example intact. */}
}
