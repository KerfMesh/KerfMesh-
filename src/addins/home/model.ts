import type {DocumentAdapter} from '../../sdk/documents'
import {assemble,footprintAt,type Placement} from '../../sdk/building'
import {readSpace,type SpaceFile} from '../../sdk/room-exchange'
import {estimate,type Usage} from '../../sdk/estimate'
import type {Changes} from '../../sdk/studio'
import {edit,checkFields} from './parameters'
import manifest from './manifest'

export type RoomNode=Placement&{name:string;linked:boolean}
export type Home={id:string;rooms:RoomNode[];rates:{floor:number;paint:number;waste:number;cut:number}}
export type Command={changes:Changes}|{add:RoomNode}|{replace:SpaceFile}|{opening:'Door'|'Window';id:string}|{remove:string}|{detach:string;newId:string}
export function newRoom(name:string,width=4,depth=3):RoomNode{
 return {name,x:0,z:0,turn:0,level:0,linked:false,
  space:{format:'km.space',version:1,units:'m',revision:0,id:crypto.randomUUID(),obstacles:[],openings:[],
   plan:{shape:'Rectangle',width,depth,height:2.8,cutWidth:1.2,cutDepth:1}}}
}
export function initial():Home{
 const a=newRoom('Living',5,4),b=newRoom('Kitchen',3,4),c=newRoom('Bedroom',4,3.5)
 a.space.openings=[{kind:'Door',face:'Back',start:2.05,width:.9,bottom:0,height:2.1,hinge:'Left'},
  {kind:'Window',face:'Left',start:1,width:1.6,bottom:.8,height:1.2}]
 b.x=5;c.z=4
 return {id:crypto.randomUUID(),rooms:[a,b,c],rates:{floor:1200,paint:180,waste:8,cut:2}}
}
function localRoom(raw:RoomNode){
 const {x,z,turn,level,name,linked,space}=raw
 if(typeof linked!=='boolean')throw Error('Missing source mode.')
 return {x,z,turn,level,name,linked,space:readSpace(JSON.stringify(space))}
}
function checkOpenings(p:RoomNode){
 if(p.space.obstacles.length)throw Error('Independent rooms cannot carry source obstacles.')
 const {width,depth,height}=p.space.plan
 for(const o of p.space.openings??[]){
  const door=o.kind==='Door',limit=door?width-.1:depth-.25
  if(o.start+o.width>limit+1e-7||o.bottom+o.height>height-(door?.08:.025)+1e-7)
   throw Error('Leave room for the '+o.kind.toLowerCase()+' frame.')
 }
}
function checkRoom(p:RoomNode){
 const r=p.space.plan
 if(r.width<2||r.width>10||r.depth<2||r.depth>9||r.height<2.1||r.height>5)throw Error('Check room dimensions.')

 if(!p.linked)checkOpenings(p)
 if(p.space.id==='home')throw Error('Reserved room ID.')
}
function validateHome(d:Home){
 if(typeof d.id!=='string'||!/^[a-f0-9-]{36}$/.test(d.id)||!Array.isArray(d.rooms)||!d.rooms.length||d.rooms.length>24)
  throw Error('A home requires 1–24 rooms.')
 for(const p of d.rooms)checkRoom(p)
 checkFields(d)
 assemble(d.rooms)
}
export function openHome(text?:string):Home{
 if(text===undefined)return initial()
 if(new TextEncoder().encode(text).length>manifest.project.maxBytes)throw Error('Home file too large.')
 const {application,version,id,rooms,rates}=JSON.parse(text)
 if(application!==manifest.id||version!==1||!Array.isArray(rooms)||rooms.length>24)throw Error('Invalid Home file.')
 const {floor,paint,waste,cut}=rates
 const doc={id,rooms:rooms.map(localRoom),rates:{floor,paint,waste,cut}}
 validateHome(doc)
 return doc
}
export function saveHome(d:Home){
 return JSON.stringify({application:manifest.id,version:1,...d})
}
export function roomAt(d:Home,id:string){
 const node=d.rooms.find(p=>p.space.id===id)
 if(!node)throw Error('Select an available room.')
 return node
}
function replace(d:Home,space:SpaceFile){
 const node=roomAt(d,space.id)
 if(!node.linked||space.revision<=node.space.revision)throw Error('Import a newer revision of the same linked room.')
 node.space=readSpace(JSON.stringify(space))
}
function detach(node:RoomNode,id:string){
 if(!node.linked)throw Error('Already independent.')
 node.linked=false
 node.space={...node.space,id,revision:0,obstacles:[]}
}
function toggle(p:RoomNode,kind:'Door'|'Window'){
 if(p.linked||!['Door','Window'].includes(kind))throw Error('Check opening type and source.')
 const s=p.space,items=s.openings??[]
 if(items.some(o=>o.kind===kind))s.openings=items.filter(o=>o.kind!==kind)
 else if(kind==='Door')s.openings=[...items,{kind,face:'Back',start:(s.plan.width-.9)/2,width:.9,bottom:0,height:2,hinge:'Left'}]
 else s.openings=[...items,{kind,face:'Left',start:(s.plan.depth-1.2)/2,width:1.2,bottom:.8,height:1}]
 s.revision++
}
export const adapter:DocumentAdapter<Home,Command>={format:manifest.id,version:1,validate:validateHome,
 apply(d,cmd){
  if('changes' in cmd)edit(d,cmd.changes)
  else if('opening' in cmd)toggle(roomAt(d,cmd.id),cmd.opening)
  else if('remove' in cmd)d.rooms.splice(d.rooms.indexOf(roomAt(d,cmd.remove)),1)
  else if('replace' in cmd)replace(d,cmd.replace)
  else if('add' in cmd)d.rooms.push(localRoom(cmd.add))
  else if('detach' in cmd)detach(roomAt(d,cmd.detach),cmd.newId)
  else throw Error('Unknown room action.')
 }}
export function append(d:Home,level:number,space?:SpaceFile){
 const p=newRoom((space?'Imported ':'Room ')+(d.rooms.length+1))
 if(space){p.space=readSpace(JSON.stringify(space));p.linked=true}
 p.level=level
 const list=d.rooms.filter(r=>r.level===level)
 p.x=Math.max(0,...list.map(r=>r.x+footprintAt(r).w))
 p.z=list[0]?.z??0
 return p
}
export function finishCost(d:Home){
 const model=assemble(d.rooms),usage:Usage[]=[]
 for(const p of model.rooms){
  usage.push({part:p.id,sku:'Floor',unit:'m²',quantity:p.floor},
   {part:p.id,sku:'Paint',unit:'m²',quantity:p.interiorM2})
 }
 const {floor,paint,waste}=d.rates
 const card={version:1 as const,currency:'INR' as const,date:'2026-12-24',source:'Local planning rates',
  rates:{Floor:{paise:Math.round(floor*100),unit:'m²' as const,waste},Paint:{paise:Math.round(paint*100),unit:'m²' as const,waste}}}
 const cost=estimate(usage,card,{delivery:0,tax:0,target:0,labor:0})
 return {model,card,total:cost.total!,rows:cost.rows}
}
