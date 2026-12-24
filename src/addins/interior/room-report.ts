import {floorPlan,wallRuns} from '../../sdk/floor'
import {readSpace,type Portal} from '../../sdk/room-exchange'
import {footprint} from '../../sdk/space'
import type {Box} from '../../sdk/dynamics'
import {box,hasDoor,door,windowOpening,hasWindow,clearance,validate,type Design} from './design'

export function snapshot(d:Design,revision:number){
 validate(d)
 const {width,height,depth,shape,cutWidth,cutDepth,cutX,cutZ}=d.room
 function bounds(id:string,b:Box){
  const {x,z}=footprint(b),[cx,,cz]=b.center
  return {id,min:[cx-x,0,cz-z],max:[cx+x,b.size[1],cz+z]}
 }
 const openings:Portal[]=[]
 if(hasDoor(d))openings.push({kind:'Door',face:'Back',start:width-d.room.doorRight-d.room.doorWidth,
  width:d.room.doorWidth,height:d.room.doorHeight,bottom:0,hinge:d.room.hinge as 'Left'|'Right'})
 if(hasWindow(d))openings.push({kind:'Window',face:'Left',start:d.room.windowBack,width:d.room.windowWidth,
  height:d.room.windowHeight,bottom:d.room.sill})
 const data={openings,format:'km.space',version:1,id:d.id,revision,units:'m',plan:{width,height,depth,shape,cutWidth,cutDepth,...(shape.startsWith('Offset')?{cutX,cutZ}:{})},
  obstacles:d.parts.map(p=>bounds(p.id,box(p)))}
 return JSON.stringify(readSpace(JSON.stringify(data)))
}
export function schedule(d:Design){
 validate(d)
 const r=d.room,{floor,perimeter}=floorPlan(r)
 const walls=wallRuns(r).map(([x,z,u,v],i)=>{
  const width=Math.hypot(u-x,v-z),height=r.height
  const gate=door(d),win=windowOpening(d)
  const opening=i===0&&hasDoor(d)?{kind:'Door',left:gate.x-gate.width/2,width:gate.width,height:gate.height,bottom:0}:
    i===1&&hasWindow(d)?{kind:'Window',left:r.windowBack,width:win.width,height:win.height,bottom:win.sill}:undefined
  const area=width*height-(opening?opening.width*opening.height:0)
  const skirting=width-(opening?.kind==='Door'?opening.width:0)
  return {id:i===0?'Back':i===1?'Left':'Run '+(i+1),x,z,u,v,width,height,opening,area,skirting}
 })
 const items=d.parts.map((p,i)=>({name:p.kind+' '+(i+1),existing:p.existing,area:p.width*p.depth,...clearance(d,p)}))
 const existing=items.reduce((a,i)=>a+(i.existing?i.area:0),0)
 const proposed=items.reduce((a,i)=>a+(i.existing?0:i.area),0)
 return {walls,items,floor,perimeter,existing,proposed,free:Math.max(0,floor-existing-proposed),
  skirting:walls.reduce((n,w)=>n+w.skirting,0),wall:walls.reduce((n,w)=>n+w.area,0)}
}
export function wallCSV(d:Design){
 return [['Wall','Start X m','Start Z m','End X m','End Z m','Length m','Height m','Opening','Width m','Height m','Sill m','Net m2','Skirting m'],
  ...schedule(d).walls.map(w=>[w.id,w.x,w.z,w.u,w.v,w.width,w.height,w.opening?.kind,w.opening?.width,w.opening?.height,w.opening?.bottom,w.area,w.skirting])]
  .map(row=>row.map(n=>typeof n==='number'?+n.toFixed(6):n).join(',')).join('\r\n')
}
