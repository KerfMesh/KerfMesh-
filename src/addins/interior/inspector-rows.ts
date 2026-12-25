import type {Changes,Field} from '../../sdk/studio'
import type {Design,Item} from './design'
import {showCut} from './cut-fields'

type Row={fields:Field[];heading?:string}
const split=(list:Field[],size:number):Row[]=>Array.from({length:Math.ceil(list.length/size)},(_,i)=>({fields:list.slice(i*size,i*size+size)}))

// Group registered fields by semantic ID. A missing optional field never changes its neighbours' bindings.
export function inspectorRows(mode:string,params:Field[],doc:Design,part:Item|undefined,changes:Changes):Row[]{
 const rows:Row[]=[]
 const target=part?.id??'room'
 const byId=new Map(params.map(f=>[f.id,f]))
 function add(keys:string,heading?:string){
  const fields=keys.split(' ').map(k=>byId.get(k.startsWith('.')?target+k:k)).filter((f):f is Field=>!!f)
  if(fields.length)rows.push({fields,heading})
 }
 if(mode==='Rates')return split(params.filter(f=>f.path[1]==='Rates'),2)
 if(mode==='Budget'){
  add('budget waste')
  add('labor delivery')
  add('installation discount')
  add('contingency tax')
  for(const f of params.filter(f=>f.path[1]==='Budget'&&f.type==='boolean'))rows.push({fields:[f]})
  return rows
 }
 if(mode==='Physics'){
  add('.mass .friction')
  add('.pushForce .duration')
  add('.offsetX .offsetZ')
  add('.forceHeight .insetMm')
  add('.load')
  add('.contactSource')
  return rows
 }
 add('.width .depth .height')
 if(part){
  add('.x .z .rotation')
  add('.finish')
  add('snapAngle')
  add('.existing')
 }else{
  roomRows(doc,changes,add)
 }
 add('.source','Measurement record')
 add(part?'.uncertainty':'.referenceMm .uncertainty')
 return rows
}

function roomRows(doc:Design,changes:Changes,add:(keys:string,heading?:string)=>void){
 const room=doc.room
 const shape=String(changes['room.shape']??room.shape)
 add('.shape')
 if(showCut('room.cutWidth',shape)){
  add('.cutWidth .cutDepth','Recess')
  add(['.cutX','.cutZ'].filter(k=>showCut('room'+k,shape)).join(' '))
 }
 add('.openings .decor')
 if(room.wallTone)add('.useColours')
 if(changes['room.openings']??room.openings){
  const kind=changes['room.openingType']??room.openingType
  add('.openingType')
  if(kind!=='Window only'){
   add('.doorWidth .doorHeight .doorRight','Back wall · Door')
   add('.hinge')
  }
  if(kind!=='Door only'){
   add('.windowWidth .windowHeight','Left wall · Window')
   add('.windowBack .sill')
  }
 }
 add('snapAngle')
}
