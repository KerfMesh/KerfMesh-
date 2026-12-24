import type {Box,Study} from '../../sdk/dynamics'
import {rotateXZ} from '../../sdk/space'
import {box,door,cabinetPanel,hasDoor,recess,type Design} from './design'

export function motion(d:Design,key:string,kind:'hinge'|'slide'|'entry',revision:number):Study {
 const p=d.parts.find(i=>i.id===key)
 if(kind!=='entry'&&p?.kind!=='Cabinet')throw Error('Select a cabinet')
 if(kind==='entry'&&!hasDoor(d))throw Error('No room door')
 const entry=kind==='entry',slide=kind==='slide'
 const opening=door(d)
 const body:Box=entry?{size:[opening.width,opening.height,.046],center:[opening.x,opening.height/2,.026]}:cabinetPanel(p!,slide)
 const {size:[w,h,depth],center:[x,y,z]}=body
 const obstacles=d.parts.filter(i=>entry||i!==p).map(box)
 const cut=recess(d)
 if(cut)obstacles.push(cut)
 const reverse=entry&&d.room.hinge==='Right'
 obstacles.push({center:[-.05,1,d.room.depth/2],size:[.1,3,d.room.depth]},
   {center:[d.room.width+.05,1,d.room.depth/2],size:[.1,3,d.room.depth]})
 obstacles.push({center:[d.room.width/2,1,d.room.depth+.05],size:[d.room.width,2,.1]})
 if(!entry&&p){
   // Solve in the cabinet frame so both joint axes remain canonical.
   // Rotate the room and each neighboring collider into that frame.
   obstacles.push({center:[d.room.width/2,1,-.05],size:[d.room.width,3,.1]})
   const yaw=box(p).yaw!
   for(const b of obstacles){
     const local=rotateXZ(b.center[0]-p.x,b.center[2]-p.z,-yaw)
     b.center=[p.x+local.x,b.center[1],p.z+local.z]
     b.yaw=(b.yaw??0)-yaw
   }
 }
 return {version:1,revision,units:'SI',body,massKg:slide?4+(p?.load??0):w*h*depth*(entry?520:650),
  joint:{kind:slide?'slide':'hinge',...(reverse?{reverse:true}:{}),anchor:[x+(reverse?1:-1)*w/2,y,slide?p!.z+p!.depth/2:z],travel:slide?depth*.8:Math.PI/2},
  gravity:[0,-9.80665,0],obstacles,seconds:1.6,hz:120}
}
