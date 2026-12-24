import {readSpace} from '../../sdk/room-exchange'
import {emptyRoom,validate,type Design} from './design'
import type {DraftRoom} from './reconstruct'

/** A bounds-only snapshot cannot identify a furniture recipe. Import only
 * the architectural shell and keep the receiving project's rates and ID. */
export function roomShell(doc:Design,text:string){
 const source=readSpace(text)
 const d=structuredClone(doc)
 emptyRoom(d)
 const r=d.room
 const door=source.openings?.find(o=>o.kind==='Door')
 const window=source.openings?.find(o=>o.kind==='Window')
 Object.assign(r,source.plan,{openings:!!(door||window),buyOpenings:false,
  openingType:door&&window?'Both':door?'Door only':window?'Window only':'Both'})
 if(door)Object.assign(r,{doorWidth:door.width,doorHeight:door.height,hinge:door.hinge,
  doorRight:+(r.width-door.start-door.width).toFixed(9)})
 if(window)Object.assign(r,{windowBack:window.start,windowWidth:window.width,windowHeight:window.height,sill:window.bottom})
 validate(d)
 const layout:DraftRoom={room:r,parts:[],skipped:source.obstacles.length}
 return {layout,source}
}
