import type {Changes} from '../../sdk/studio'
import type {DraftRoom} from './reconstruct'
export function scanChanges(layout:DraftRoom|undefined,colour:boolean):Changes{
 const changes:Changes=colour?{'room.useColours':true}:{}
 if(!layout)return changes
 const r=layout.room
 for(const key of ['width','depth','height','openings','decor','openingType','buyOpenings','shape','cutWidth','cutDepth','cutX','cutZ',
   'doorWidth','doorHeight','doorRight','hinge','windowWidth','windowBack','windowHeight','sill'] as const)
  changes['room.'+key]=r[key]
 if(r.openings)for(const key of Object.keys(r.observations??{}))
  changes['room.'+key]=r.observations![key].metres
 return changes
}
