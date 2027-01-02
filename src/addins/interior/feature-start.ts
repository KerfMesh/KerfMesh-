import {fromLink} from './quick-plan'
import {emptyRoom,make,sample,validate,type Design,type Item} from './design'
import {collection} from './stock'

type Controls={
 changeView:(mode:string)=>void
 setTab:(name:string)=>void
 select:(id:string,expand?:boolean)=>void
 arrange:(item:Item)=>void
}
export type InteriorStart=(controls:Controls)=>void

async function example(feature:string){
 const d=sample()
 if(feature==='room-3d'||feature==='budget')return d
 emptyRoom(d)
 if(feature==='place')d.parts=[make('Sofa',2.8,2.2)]
 if(feature==='wardrobe'||feature==='kitchen'){
  await collection()
  d.parts=feature==='wardrobe'?[make('Wardrobe',2.8,.36)]:[
   make('Kitchen island',2.8,2.3),make('Pantry',1.04,.36),make('Sink unit',1.82,.36),
   make('Drawer base',2.68,.36),make('Hob unit',3.53,.36)]
 }
 return d
}

async function calculated(feature:string,hash:string){
 const result=fromLink(feature,hash)
 if(!result)return
 const {d,blocks}=result
 if(blocks.length){
  await collection()
  d.parts=blocks.map(p=>({...make(p.kind,p.x,p.z,p.id),...p}))
 }
 try{validate(d);return d}catch{return}
}

// Saved projects bypass this path. A plain link always opens the original example.
export async function interiorStart(feature:string,hash=''):Promise<{initial:Design;start:InteriorStart}|undefined>{
 if(!['room','room-3d','plan-2d','budget','place','wardrobe','kitchen'].includes(feature))return
 const design=await calculated(feature,hash)
 if(feature==='room'&&!design)return
 const initial=design??await example(feature)
 if(['room-3d','room'].includes(feature))return {initial,start:c=>c.changeView('Room')}
 if(feature==='budget')return {initial,start:c=>c.setTab('Budget')}
 if(feature==='plan-2d')return {initial,start:c=>{c.changeView('Plan');c.select('room')}}
 if(feature==='place'){
  const sofa=initial.parts.pop()!
  return {initial,start:c=>c.arrange(sofa)}
 }
 if(feature==='wardrobe')return {initial,start:c=>{c.changeView('Front');c.select(initial.parts[0].id)}}
 return {initial,start:c=>c.select(initial.parts[0].id,false)}
}
