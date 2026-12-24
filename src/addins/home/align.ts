import {assemble,world,type Placement} from '../../sdk/building'
import type {SpaceFile} from '../../sdk/room-exchange'
import {append,adapter,roomAt,type Home} from './model'

function door(space:SpaceFile){
 const found=space.openings?.find(p=>p.kind==='Door'&&p.face==='Back')
 if(!found)throw Error('Both snapshots need a back-wall door.')
 return found
}
function center(p:Placement){
 const opening=door(p.space)
 return world(p,opening.start+opening.width/2,0)
}
/** Align the two surveyed, straight back walls in opposite directions.
 * The resulting source remains local to its original room frame. */
export function acrossDoor(home:Home,id:string,space:SpaceFile){
 const fixed=roomAt(home,id)
 const a=door(fixed.space),b=door(space)
 if(Math.abs(a.width-b.width)>1e-7||Math.abs(a.height-b.height)>1e-7)
  throw Error('Opening sizes differ. Check both measurements before joining.')
 const room=append(home,fixed.level,space)
 room.turn=(fixed.turn+180)%360
 room.x=room.z=0
 const [x,z]=center(fixed),[u,v]=center(room)
 room.x=x-u
 room.z=z-v
 const rooms=[...home.rooms,room]
 adapter.validate({...home,rooms})
 const {edges}=assemble(rooms)
 const adjacent=edges.filter(e=>e.b===space.id)
 if(!adjacent.some(e=>e.a===id&&e.aligned)||adjacent.some(e=>e.clash))
  throw Error('Check adjoining walls and door positions.')
 return room
}
export function doorReview(home:Home,id:string,space:SpaceFile){
 try{return {room:acrossDoor(home,id,space)}}
 catch(e){return {problem:(e as Error).message}}
}
