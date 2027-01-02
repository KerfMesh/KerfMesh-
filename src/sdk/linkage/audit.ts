import {Box3} from 'three'
import {auditDrive,type Link} from '../../lib/physics/mechanism'
import type {Joint} from './contacts'
import type {Item} from './features'
import type {MechanismPlan} from './constraints'
import type {TessellatedPart} from '../kernel'

/** Retain only occurrence IDs and joint incidence after the worker drops its
 * triangles. Ground cannot bridge two otherwise disconnected moving islands. */
export function connectionMap(items:Item[],joints:Joint[],rigid:number[][]=[],hubs:number[]=[]){
 const edges=items.map(()=>new Set<number>())
 function mate(a:number,b:number){edges[a].add(b);edges[b].add(a)}
 for(const {a,b} of joints)mate(a,b)
 rigidPairs(items,rigid,edges)
 const hub=new Set(hubs),seats=new Set<number>()
 for(const {a,b,kind} of joints)if(kind==='ball'&&hub.has(a)!==hub.has(b))seats.add(hub.has(a)?b:a)
 return {ids:items.map(x=>x.part.id),edges,seats}
}
function rigidPairs(items:Item[],rigid:number[][],edges:Set<number>[]){
 // A shared STEP parent alone cannot transmit motion across open space.
 // Allow grouped mounts only along chains of boxes within 0.05 mm per axis.
 // This rejects definite gaps cheaply. Box overlap does not prove a weld.
 const bounds:Box3[]=[]
 const box=(id:number)=>bounds[id]??=new Box3().setFromArray(items[id].part.positions).expandByScalar(.000025)
 for(const group of rigid)for(const i of group)for(const j of group)if(i<j){
  if(box(i).intersectsBox(box(j))){edges[i].add(j);edges[j].add(i)}
  else{edges[i].delete(j);edges[j].delete(i)}
 }
}
export type ConnectionMap=ReturnType<typeof connectionMap>
function reach(graph:ConnectionMap,driver:number,indices:number[]){
 const keep=new Set(indices),links:Link[]=[]
 for(const i of indices)for(const j of graph.edges[i])if(keep.has(j))links.push({from:String(i),to:String(j)})
 return auditDrive(indices.map(String),String(driver),links).disconnected.map(Number)
}
const listed=(parts:number[])=>parts.map(i=>i+1).join(', ')
/** Candidate geometry is evidence for a connection, never a claim about
 * bearing fit. Re-check after selecting a plan, before solving or applying loads. */
export function checkDrive(parts:readonly TessellatedPart[],plan:MechanismPlan){
 const {members,rods,followers,driver,anchored,connections}=plan
 if(!connections)throw Error('Missing joint evidence. Detect joints before applying torque.')
 const {ids,seats}=connections
 if(parts.length!==ids.length||ids.some((id,i)=>id!==parts[i]?.id))
   throw Error('Assembly changed. Detect joints again before applying torque.')
 const moving=new Set(members)
 if(moving.has(anchored)||[driver,...rods,...followers].some(i=>!moving.has(i)))
   throw Error('Incomplete drive path. Check rods, followers and support.')
 const open=[...seats].filter(i=>!moving.has(i))
 if(open.length)throw Error('Unclosed rotor branch at part '+listed(open)+'. Check pitch links and bearings.')
 const cut=reach(connections,driver,members)
 if(cut.length)throw Error('No moving drive path to part '+listed(cut)+'.')
 const isolated=reach(connections,driver,ids.map((_,i)=>i))
 if(isolated.includes(anchored))throw Error('Reference disconnected from the drive.')
 return isolated
}
