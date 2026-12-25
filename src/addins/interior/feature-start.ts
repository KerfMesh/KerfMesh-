import {emptyRoom,make,sample,type Design,type Item} from './design'
import {collection} from './stock'

type Controls={
 changeView:(mode:string)=>void
 setTab:(name:string)=>void
 select:(id:string,expand?:boolean)=>void
 arrange:(item:Item)=>void
}
export type InteriorStart=(controls:Controls)=>void

// Create only built-in room layouts. Links cannot supply files, dimensions or prices.
export async function interiorStart(feature:string):Promise<{initial:Design;start:InteriorStart}|undefined>{
 if(!['room-3d','plan-2d','budget','place','wardrobe','kitchen'].includes(feature))return
 const initial=sample()
 if(feature==='room-3d')return {initial,start:c=>c.changeView('Room')}
 if(feature==='budget')return {initial,start:c=>c.setTab('Budget')}
 emptyRoom(initial)
 if(feature==='plan-2d')return {initial,start:c=>{c.changeView('Plan');c.select('room')}}
 if(feature==='place')return {initial,start:c=>c.arrange(make('Sofa',2.8,2.2))}
 await collection()
 if(feature==='wardrobe'){
  initial.parts=[make('Wardrobe',2.8,.36)]
  return {initial,start:c=>{c.changeView('Front');c.select(initial.parts[0].id)}}
 }
 initial.parts=[make('Kitchen island',2.8,2.3),make('Pantry',1.04,.36),make('Sink unit',1.82,.36),
  make('Drawer base',2.68,.36),make('Hob unit',3.53,.36)]
 return {initial,start:c=>c.select(initial.parts[0].id,false)}
}
