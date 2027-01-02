import {connectionMap} from './audit'
import {contacts} from './contacts'
import {features} from './features'
import {inclined} from './inclined'
import {planar} from './planar'
import type {TessellatedPart} from '../kernel'
export function inferMotion(parts:readonly TessellatedPart[]){
 if(parts.length<2)throw Error('Select a STEP assembly with separate solids. A single solid has no dependent joints.')
 if(parts.length>256)throw Error('Motion studies support up to 256 parts. Export a smaller mechanism.')
 const items=parts.map(features)
 const joints=contacts(items)
 const swash=inclined(items,joints)
 const plans=swash?[]:planar(items,joints)
 if(swash)plans.unshift(swash)
 else{
  const connections=connectionMap(items,joints)
  for(const plan of plans)plan.connections=connections
 }
 const names=plans.map((p,i)=>(i+1)+' · '+p.label)
 const count=(kind:string)=>joints.filter(j=>j.kind===kind).length
 const review={names,pins:count('pin'),balls:count('ball'),patterns:count('pattern'),
  pairs:joints.filter(j=>j.kind!=='pattern').map(j=>({a:j.a,b:j.b,kind:j.kind,mm:j.radius*1000}))}
 return {review,plans}
}
export type Review=ReturnType<typeof inferMotion>['review']
