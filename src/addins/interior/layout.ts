import {footprint} from '../../sdk/space'
import {box,fits,type Design,type Item} from './design'

export function angle(degrees:number,mode='Free'){
 const step=mode==='Free'?.1:parseFloat(mode)
 const tick=Math.round(degrees/step)
 return ((Math.round(tick*step*10)%3600+3600)%3600)/10
}

// Search nearby cells first. Bound the search by the validated room and
// skip cells outside the current best radius. Never modify the input design.
export function nearest(d:Design,p:Item){
 const r=footprint(box(p)),w=d.room.width,h=d.room.depth
 const minX=Math.ceil(r.x*20-1e-8),maxX=Math.floor((w-r.x)*20+1e-8)
 const minZ=Math.ceil(r.z*20-1e-8),maxZ=Math.floor((h-r.z)*20+1e-8)
 const sorted=(a:number,b:number,v:number)=>Array.from({length:b-a+1},(_,i)=>(a+i)/20)
   .sort((i,j)=>Math.abs(i-v)-Math.abs(j-v))
 const xs=sorted(minX,maxX,p.x),zs=sorted(minZ,maxZ,p.z)
 let best:Item|undefined,limit=Infinity
 for(const z of zs){
  if((z-p.z)**2>=limit)break
  for(const x of xs){
   const distance=(x-p.x)**2+(z-p.z)**2
   if(distance>=limit)break
   const next={...p,x,z}
   if(fits(d,next)){limit=distance;best=next;break}
  }
 }
 return best
}

export type Side='Left'|'Right'|'Back'|'Front'|'Centre'
export function align(d:Design,p:Item,side:Side){
 const r=footprint(box(p))
 const x=side==='Left'?r.x:side==='Right'?d.room.width-r.x:side==='Centre'?d.room.width/2:p.x
 const z=side==='Back'?r.z:side==='Front'?d.room.depth-r.z:side==='Centre'?d.room.depth/2:p.z
 return {...p,x:+x.toFixed(8),z:+z.toFixed(8)}
}
export function duplicate(d:Design,p:Item){
 if(d.parts.length>=32)throw Error('This preview supports 32 items.')
 const copy={...p,id:crypto.randomUUID(),existing:p.kind==='Object',source:'Design',uncertainty:0}
 delete copy.observations
 return nearest(d,copy)??copy
}
export function withPiece(d:Design,p:Item){
 const parts=d.parts.slice(),index=parts.findIndex(i=>i.id===p.id)
 if(index<0)parts.push(p)
 else parts[index]=p
 return {...d,parts}
}
